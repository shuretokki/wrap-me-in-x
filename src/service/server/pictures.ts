import { env } from "cloudflare:workers";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { Effect } from "effect";
import { checkUpload } from "#boundary/upload.ts";
import { database } from "./database";
import { ask, Refusal } from "./failures";
import { pictureKey } from "./leave";
import { picture, site } from "./schema";

const MAX_ACCOUNT_MB = 100;
const BYTES_PER_MB = 1_000_000;

async function nameOf(userId: string, bytes: Uint8Array) {
  // one person can never name a file of somebody else.
  const own = new TextEncoder().encode(userId);
  const buf = new Uint8Array(own.length + bytes.length);
  buf.set(own);
  buf.set(bytes, own.length);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return new Uint8Array(hash).toHex();
}

// one statement, because two uploads at once could pass a limit.
const count = (name: string, userId: string, size: number) =>
  ask(() =>
    database().run(
      sql`insert into picture (name, user_id, size) select ${name}, ${userId}, ${size} where (select coalesce(sum(size), 0) from picture where user_id = ${userId}) + ${size} <= ${MAX_ACCOUNT_MB * BYTES_PER_MB} on conflict do nothing`,
    ),
  );

const find = (name: string) =>
  ask(() =>
    database()
      .select({ name: picture.name })
      .from(picture)
      .where(eq(picture.name, name))
      .get(),
  );

/**
 * Keep one picture for a person.
 *
 * Its name comes from its content, which makes a repeated upload free.
 *
 * @param userId - Person who signed in.
 * @param bytes - File from a browser, not checked yet.
 * @returns Path for a site's documents, with its size in pixels.
 */
export function keepPicture(
  userId: string,
  bytes: Uint8Array<ArrayBuffer>,
) {
  return Effect.gen(function* () {
    const file = checkUpload(bytes);
    if (file.isErr()) {
      return yield* new Refusal({ status: 400, message: file.error });
    }
    const { type, ext, width, height } = file.value;
    const hash = yield* ask(() => nameOf(userId, bytes));
    const name = `${hash}.${ext}`;
    const key = pictureKey(name);
    if ((yield* find(name)) === undefined) {
      // our database names only files that exist, so this comes first.
      yield* ask(() =>
        env.FILES.put(key, bytes, {
          httpMetadata: { contentType: type },
        }),
      );
      yield* count(name, userId, bytes.length);
    }
    if ((yield* find(name)) === undefined) {
      yield* ask(() => env.FILES.delete(key));
      return yield* new Refusal({
        status: 413,
        message: `Your pictures fill ${MAX_ACCOUNT_MB} MB, which is all we can keep.`,
      });
    }
    return { src: `/${key}`, width, height };
  });
}

/**
 * Look whether a live page shows a picture.
 *
 * @param name - Name of a picture.
 * @returns False for a draft, and after a page was taken down.
 */
export const isPublic = (name: string) =>
  database()
    .select({ name: picture.name })
    .from(picture)
    .innerJoin(site, eq(site.userId, picture.userId))
    .where(
      and(
        eq(picture.name, name),
        eq(picture.published, true),
        isNotNull(site.published),
      ),
    )
    .get()
    .then((row) => row !== undefined);

/**
 * Look whether a picture belongs to a person.
 *
 * @param name - Name of a picture.
 * @param userId - Person who signed in.
 * @returns Whether this person uploaded it.
 */
export const isOwn = (name: string, userId: string) =>
  database()
    .select({ name: picture.name })
    .from(picture)
    .where(and(eq(picture.name, name), eq(picture.userId, userId)))
    .get()
    .then((row) => row !== undefined);
