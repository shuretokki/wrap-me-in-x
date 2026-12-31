import { env } from "cloudflare:workers";
import { and, eq, isNotNull, isNull, or, sql } from "drizzle-orm";
import { Effect } from "effect";
import { checkUpload } from "#boundary/upload.ts";
import { database } from "./database";
import { ask, Refusal } from "./failures";
import { pictureKey } from "./leave";
import { picture, site } from "./schema";

const MAX_ACCOUNT_MB = 100;
const BYTES_PER_MB = 1_000_000;
const pictureKeyRandomBytes = 32;

async function fingerprintOf(userId: string, bytes: Uint8Array) {
  const own = new TextEncoder().encode(userId);
  const buf = new Uint8Array(own.length + bytes.length);
  buf.set(own);
  buf.set(bytes, own.length);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return new Uint8Array(hash).toHex();
}

// one statement, because two uploads at once could pass a limit.
const register = ({
  name,
  userId,
  size,
  hash,
}: {
  name: string;
  userId: string;
  size: number;
  hash: string;
}) =>
  ask(() =>
    database().run(
      sql`insert into picture (name, user_id, size, fingerprint)
          select ${name}, ${userId}, ${size}, ${hash}
          where (select coalesce(sum(size), 0) from picture where user_id = ${userId}) + ${size} <= ${MAX_ACCOUNT_MB * BYTES_PER_MB}
          on conflict do nothing`,
    ),
  );

const renew = (userId: string, hash: string, legacyName: string) =>
  ask(() =>
    database()
      .update(picture)
      .set({ unusedSince: null })
      .where(
        and(
          eq(picture.userId, userId),
          or(
            eq(picture.fingerprint, hash),
            and(
              isNull(picture.fingerprint),
              eq(picture.name, legacyName),
            ),
          ),
        ),
      )
      .returning({ name: picture.name })
      .all(),
  );

/**
 * Keep one picture for a person.
 *
 * Renew an upload of identical bytes without charging quota again.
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
    const hash = yield* ask(() => fingerprintOf(userId, bytes));
    const legacyName = `${hash}.${ext}`;
    const [kept] = yield* renew(userId, hash, legacyName);
    if (kept !== undefined) {
      return { src: `/${pictureKey(kept.name)}`, width, height };
    }

    const token = crypto.getRandomValues(
      new Uint8Array(pictureKeyRandomBytes),
    );
    const name = `${token.toHex()}.${ext}`;
    const key = pictureKey(name);
    // our database names only files that exist, so this comes first.
    yield* ask(() =>
      env.FILES.put(key, bytes, {
        httpMetadata: { contentType: type },
      }),
    );
    const saved = yield* register({
      name,
      userId,
      size: bytes.length,
      hash,
    });
    if (saved.meta.changes > 0) {
      return { src: `/${key}`, width, height };
    }

    const [match] = yield* renew(userId, hash, legacyName);
    yield* ask(() => env.FILES.delete(key)).pipe(Effect.ignore);
    if (match !== undefined) {
      return { src: `/${pictureKey(match.name)}`, width, height };
    }
    return yield* new Refusal({
      status: 413,
      message: `Your pictures fill ${MAX_ACCOUNT_MB} MB, which is all we can keep.`,
    });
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
