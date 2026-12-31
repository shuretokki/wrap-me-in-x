import { and, count, eq, isNotNull, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { Effect } from "effect";
import { draftGithub } from "#lib/content/github.ts";
import { checkSite, picturesOf } from "#service/site-draft.ts";
import { database } from "./database";
import { ask, Refusal } from "./failures";
import { readGithub } from "./github-source";
import { checkAddressFree } from "./held-address";
import { picture, site, user } from "./schema";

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
 * Store a person's draft, unless a newer one exists.
 *
 * @param userId - Person who signed in.
 * @param doc - Documents from a browser, not checked yet.
 * @param version - Expected revision and optional terminal access check.
 * @returns New revision.
 */
export function saveDraft(
  userId: string,
  doc: unknown,
  version: { revision: number; guard?: SQL },
) {
  const { revision, guard } = version;
  return Effect.gen(function* () {
    const docs = checkSite(doc);
    if (docs.isErr()) {
      return yield* new Refusal({
        status: 400,
        message: docs.error.join(", "),
      });
    }
    const { profile } = docs.value;
    const clean =
      profile.github === undefined && profile.githubTab === undefined
        ? profile
        : draftGithub(profile, yield* readGithub(userId));
    const draft = JSON.stringify({ ...docs.value, profile: clean });
    const next = revision + 1;
    const paths = picturesOf(docs.value);
    const db = database();
    const referenced = and(
      eq(picture.userId, userId),
      sql`concat('/media/', ${picture.name}) in (select value from json_each(${JSON.stringify(paths)}))`,
    );
    const ownedCount = db
      .select({ count: count() })
      .from(picture)
      .where(referenced);
    const ownsAllPictures = sql`(${ownedCount}) = ${paths.length}`;
    const save =
      revision === 0
        ? db
            .insert(site)
            .select(
              db
                .select({
                  id: sql<string>`${crypto.randomUUID()}`.as("id"),
                  userId: user.id,
                  address: sql`null`.as("address"),
                  draft: sql<string>`${draft}`.as("draft"),
                  revision: sql<number>`${next}`.as("revision"),
                  generation: sql<number>`0`.as("generation"),
                  published: sql`null`.as("published"),
                  publishedRevision: sql`null`.as("publishedRevision"),
                  notice: sql`null`.as("notice"),
                })
                .from(user)
                .where(
                  and(eq(user.id, userId), guard, ownsAllPictures),
                ),
            )
            .onConflictDoNothing()
            .returning({ id: site.id })
        : db
            .update(site)
            .set({ draft, revision: next })
            .where(
              and(
                eq(site.userId, userId),
                eq(site.revision, revision),
                guard,
                ownsAllPictures,
              ),
            )
            .returning({ id: site.id });
    const renew = db
      .update(picture)
      .set({ unusedSince: null })
      .where(
        and(
          sql`changes() = 1`,
          referenced,
          isNotNull(picture.unusedSince),
        ),
      );
    // keep renewal after save. changes() refers to that write.
    const [[row], rows] = yield* ask(() =>
      db.batch([ownedCount, save, renew]),
    );
    if (row?.count !== paths.length) {
      return yield* new Refusal({
        status: 400,
        message: "A picture is missing. Add it again.",
      });
    }
    if (rows.length === 0) {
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
  return Effect.suspend(() =>
    checkAddressFree(database(), id, address),
  );
}
