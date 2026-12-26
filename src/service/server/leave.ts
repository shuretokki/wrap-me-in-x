import { and, eq } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { Effect } from "effect";
import { ask } from "./failures";
import { holdAddress } from "./held-address";
import { account, picture, site } from "./schema";

const R2_MAX_BATCH_KEYS = 1000;
const REVOKE_TIMEOUT_MS = 5000;

interface Files {
  list(options: {
    prefix: string;
    cursor?: string;
  }): Promise<
    { objects: Array<{ key: string }> } & (
      | { truncated: true; cursor: string }
      | { truncated: false }
    )
  >;
  delete(keys: Array<string>): Promise<void>;
}

/** Ends our access to one GitHub account row. */
type Revoke = (
  accountId: string,
  signal: AbortSignal,
) => Promise<Response>;

/**
 * Remove known keys and all keys that start with a prefix.
 *
 * @param files - Store that holds these keys.
 * @param keys - Keys known before listing.
 * @param prefix - Optional prefix for additional keys.
 * @returns Completion of every deletion, or a store error.
 */
export const dropFiles = Effect.fnUntraced(function* (
  files: Files,
  keys: ReadonlyArray<string>,
  prefix?: string,
) {
  let names = keys;
  let cursor: string | undefined;
  let more = prefix !== undefined;
  for (;;) {
    for (let i = 0; i < names.length; i += R2_MAX_BATCH_KEYS) {
      const batch = names.slice(i, i + R2_MAX_BATCH_KEYS);
      yield* ask(() => files.delete(batch));
    }
    if (!more || prefix === undefined) {
      return;
    }
    const opts = cursor === undefined ? { prefix } : { prefix, cursor };
    const page = yield* ask(() => files.list(opts));
    names = page.objects.map(({ key }) => key);
    more = page.truncated;
    cursor = page.truncated ? page.cursor : undefined;
  }
});

/**
 * Remove files for one publication, including its threads.
 *
 * @param files - Store for published pages.
 * @param prefix - File prefix, or null if no publication exists.
 * @returns Completion, including when no files exist, or a store error.
 */
export function dropPublication(files: Files, prefix: string | null) {
  return prefix === null
    ? Effect.void
    : dropFiles(
        files,
        [`${prefix}.html`, `${prefix}.css`],
        `${prefix}/`,
      );
}

/**
 * Build a picture key shared by uploads and account cleanup.
 *
 * @param name - Name from our picture table.
 * @returns Relative R2 key without a leading slash.
 */
export function pictureKey(name: string) {
  return `media/${name}`;
}

const reportKept = (why: string) =>
  Effect.logWarning("GitHub may keep our access", why);

const revokeGithub = Effect.fnUntraced(function* <T>(
  db: BaseSQLiteDatabase<"async", T>,
  userId: string,
  revoke: Revoke,
) {
  const rows = yield* ask(() =>
    db
      .select({ id: account.id })
      .from(account)
      .where(
        and(
          eq(account.userId, userId),
          eq(account.providerId, "github"),
        ),
      )
      .all(),
  );
  for (const { id } of rows) {
    yield* Effect.tryPromise((signal) => revoke(id, signal)).pipe(
      Effect.tap((res) =>
        res.ok ? Effect.void : reportKept(`status ${res.status}`),
      ),
      Effect.tapError(({ cause }) => reportKept(String(cause))),
      Effect.ignore,
    );
  }
});

interface Publication {
  id: string;
  generation: number;
  published: string | null;
}

function clearPublication<T>(
  db: BaseSQLiteDatabase<"async", T>,
  own: Publication,
  review?: { notice: string; open: SQL },
) {
  return db
    .update(site)
    .set({
      published: null,
      generation: own.generation + 1,
      notice: review?.notice,
    })
    .where(
      and(
        eq(site.id, own.id),
        eq(site.generation, own.generation),
        review?.open,
      ),
    )
    .returning({ id: site.id });
}

/**
 * Clear a site's public pointer and invalidate older publish requests.
 *
 * @param db - Store for published sites.
 * @param userId - Person who owns this site.
 * @param moderation - Optional report condition, notice and commit.
 * @returns Previous publication state, undefined if no site matches,
 * or a store error.
 */
export const unpublishSite = Effect.fnUntraced(function* <T>(
  db: BaseSQLiteDatabase<"async", T>,
  userId: string,
  moderation?: {
    notice: string;
    open: SQL;
    apply: (
      write: ReturnType<typeof clearPublication<T>>,
      own: Publication,
    ) => Promise<Array<{ id: string }>>;
  },
) {
  for (;;) {
    const [own] = yield* ask(() =>
      db
        .select({
          id: site.id,
          generation: site.generation,
          published: site.published,
        })
        .from(site)
        .where(and(eq(site.userId, userId), moderation?.open))
        .all(),
    );
    if (own === undefined) {
      return undefined;
    }
    const write = clearPublication(db, own, moderation);
    const done = yield* ask(() =>
      moderation === undefined
        ? write.all()
        : moderation.apply(write, own),
    );
    if (done.length > 0) {
      return own;
    }
  }
});

/**
 * Remove hosted content before Better Auth deletes a person.
 *
 * @param deps - Database, file store and a way to leave GitHub.
 * @param userId - Person whose account will be deleted.
 * @returns Completion of cleanup, or a store error that permits retry.
 */
export const leave = Effect.fnUntraced(function* <T>(
  deps: {
    db: BaseSQLiteDatabase<"async", T>;
    files: Files;
    revoke: Revoke;
  },
  userId: string,
) {
  const { db, files } = deps;
  yield* holdAddress(db, userId);
  const own = yield* unpublishSite(db, userId);
  if (own !== undefined) {
    yield* dropFiles(files, [], `pages/${own.id}/`);
  }
  const pics = yield* ask(() =>
    db
      .select({ name: picture.name })
      .from(picture)
      .where(eq(picture.userId, userId))
      .all(),
  );
  yield* dropFiles(
    files,
    pics.map(({ name }) => pictureKey(name)),
  );
  yield* revokeGithub(db, userId, deps.revoke).pipe(
    Effect.timeout(REVOKE_TIMEOUT_MS),
    Effect.tapError(() => reportKept("no answer in time")),
    Effect.ignore,
  );
});
