import { and, eq, ne } from "drizzle-orm";
import { Effect } from "effect";
import type { SiteDocuments } from "../../lib/content/site";
import { ownGithub } from "../../lib/content/github";
import { parseJson } from "../../boundary/json";
import { checkSite, picturesOf } from "../site-draft";
import { z } from "zod";
import { database } from "./database";
import { ask, Refusal } from "./failures";
import { verifiedGithubLogin } from "./github";
import { picture, site } from "./schema";

const BEHIND =
  "This site changed in another window. Reload to continue there.";

/**
 * Find a person's own site.
 *
 * @param userId - Person who signed in.
 * @returns Stored row, or undefined before a first save.
 */
export function findOwn(userId: string) {
  return ask(() =>
    database().select().from(site).where(eq(site.userId, userId)).get(),
  );
}

/**
 * Read documents that `saveDraft` stored.
 *
 * @param draft - Stored JSON.
 * @returns Checked documents, or a refusal when rules changed since.
 */
export function readDocs(draft: string) {
  const docs = parseJson(draft, z.unknown())
    .mapErr((err) => [err])
    .andThen(checkSite);
  return docs.isOk()
    ? Effect.succeed(docs.value)
    : Effect.fail(
        new Refusal({
          status: 400,
          message: `Your saved draft needs a fix: ${docs.error.join(", ")}`,
        }),
      );
}

function ownPictures(userId: string, docs: SiteDocuments) {
  return Effect.gen(function* () {
    const rows = yield* ask(() =>
      database()
        .select({ name: picture.name })
        .from(picture)
        .where(eq(picture.userId, userId)),
    );
    const own = new Set(rows.map(({ name }) => `/media/${name}`));
    if (!picturesOf(docs).every((path) => own.has(path))) {
      yield* new Refusal({
        status: 400,
        message: "A picture is missing. Add it again.",
      });
    }
  });
}

/**
 * Store a person's draft, unless a newer one exists.
 *
 * @param userId - Person who signed in.
 * @param doc - Documents from a browser, not checked yet.
 * @param revision - Revision that this browser last saw, 0 for none.
 * @returns New revision.
 */
export function saveDraft(
  userId: string,
  doc: unknown,
  revision: number,
) {
  return Effect.gen(function* () {
    const docs = checkSite(doc);
    if (docs.isErr()) {
      return yield* new Refusal({
        status: 400,
        message: docs.error.join(", "),
      });
    }
    yield* ownPictures(userId, docs.value);
    const { profile } = docs.value;
    const login = yield* verifiedGithubLogin(userId, profile.github);
    const draft = JSON.stringify({
      ...docs.value,
      profile: ownGithub(profile, login),
    });
    const next = revision + 1;
    const res = yield* ask(() =>
      revision === 0
        ? database()
            .insert(site)
            .values({
              id: crypto.randomUUID(),
              userId,
              draft,
              revision: next,
            })
            .onConflictDoNothing()
            .returning({ id: site.id })
        : database()
            .update(site)
            .set({ draft, revision: next })
            .where(
              and(eq(site.userId, userId), eq(site.revision, revision)),
            )
            .returning({ id: site.id }),
    );
    if (res.length === 0) {
      return yield* new Refusal({ status: 409, message: BEHIND });
    }
    return { revision: next };
  });
}

/**
 * Look whether somebody else holds an address.
 *
 * @param id - Site that wants it.
 * @param address - Checked address.
 * @returns Nothing, or a refusal when it is taken.
 */
export function checkFree(id: string, address: string) {
  return Effect.gen(function* () {
    const other = yield* ask(() =>
      database()
        .select({ id: site.id })
        .from(site)
        .where(and(eq(site.address, address), ne(site.id, id)))
        .get(),
    );
    if (other !== undefined) {
      yield* new Refusal({
        status: 409,
        message: "Somebody already has this address. Try another one.",
      });
    }
  });
}
