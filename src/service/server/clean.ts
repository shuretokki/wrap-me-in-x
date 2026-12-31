import { and, inArray, lt, lte, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { Clock, Data, Effect } from "effect";
import { ask } from "./failures";
import type { StoreError } from "./failures";
import { dropFiles } from "./leave";
import {
  cliSession,
  deviceCode,
  heldAddress,
  picture,
  rateLimit,
  report,
  session,
  site,
  verification,
  visit,
} from "./schema";
import { VISIT_RETENTION_DAYS, visitDay } from "./visits";

const DAY_MS = 24 * 60 * 60 * 1000;
const CLOSED_REPORT_RETENTION_MS = 180 * DAY_MS;
const unusedPictureRetentionMs = 7 * DAY_MS;
const PAGE_RELEASE_PATTERN =
  /^(pages\/[^/]+\/[^/]+?)(?:\.(?:html|css)$|\/)/;

const draftIsObject = sql`case when json_valid(${site.draft})
  then json_type(${site.draft}) = 'object' else 0 end`;

const pictureUnused = sql`(
  ${picture.userId} not in (
    select ${site.userId} from ${site} where not (${draftIsObject})
  )
  and not (${picture.published} and ${picture.userId} in (
    select ${site.userId} from ${site} where ${site.published} is not null
  ))
  and (${picture.userId}, concat('/media/', ${picture.name})) not in (
    with refs as materialized (
      select ${site.userId} as owner, ref.atom, ref.key
      from ${site}
      cross join json_tree(case when ${draftIsObject} then ${site.draft} else '{}' end) as ref
      where ref.atom glob '/media/*' or ref.key glob '/media/*'
    )
    select owner, atom from refs where atom glob '/media/*'
    union all
    select owner, key from refs where key glob '/media/*'
  )
)`;

interface Files {
  list(options: {
    prefix: string;
    cursor?: string;
  }): Promise<
    { objects: Array<{ key: string; uploaded: Date }> } & (
      | { truncated: true; cursor: string }
      | { truncated: false }
    )
  >;
  delete(keys: Array<string>): Promise<void>;
}

interface Counts {
  deleted: number;
  failed: number;
}

class CleanupFailed extends Data.TaggedError("CleanupFailed")<{
  readonly counts: Record<string, Counts>;
}> {}

function tally(
  rows: Effect.Effect<Array<{ deleted: number }>, StoreError>,
) {
  return rows.pipe(
    Effect.match({
      onSuccess: (rows) => ({ deleted: rows.length, failed: 0 }),
      onFailure: () => ({ deleted: 0, failed: 1 }),
    }),
  );
}

function namesIn(names: ReadonlyArray<string>) {
  // bind one JSON value because a full R2 page exceeds D1's limit.
  // see https://developers.cloudflare.com/d1/platform/limits/
  return sql`(select value from json_each(${JSON.stringify(names)}))`;
}

function prune(
  files: Files,
  before: number,
  scan: {
    prefix: string;
    name: (key: string) => string | undefined;
    live: (
      names: ReadonlyArray<string>,
    ) => Effect.Effect<Array<{ name: string | null }>, StoreError>;
  },
) {
  return Effect.gen(function* () {
    let deleted = 0;
    const sweep = Effect.gen(function* () {
      const { prefix, name, live } = scan;
      let cursor: string | undefined;
      do {
        const opts =
          cursor === undefined ? { prefix } : { prefix, cursor };
        const page = yield* ask(() => files.list(opts));
        const candidates = new Map<string, string>();
        for (const obj of page.objects) {
          const ref = name(obj.key);
          if (ref !== undefined && obj.uploaded.getTime() < before) {
            candidates.set(obj.key, ref);
          }
        }
        if (candidates.size > 0) {
          const rows = yield* live([...new Set(candidates.values())]);
          const kept = new Set(rows.map((row) => row.name));
          const keys = [...candidates].flatMap(([key, ref]) =>
            kept.has(ref) ? [] : [key],
          );
          yield* dropFiles(files, keys);
          deleted += keys.length;
        }
        cursor = page.truncated ? page.cursor : undefined;
      } while (cursor !== undefined);
    });
    return yield* sweep.pipe(
      Effect.match({
        onSuccess: () => ({ deleted, failed: 0 }),
        onFailure: () => ({ deleted, failed: 1 }),
      }),
    );
  });
}

/**
 * Clear expired account records and old files without a live reference.
 *
 * @param db - Store for accounts, sites and picture records.
 * @param files - Store for published pages and pictures.
 * @returns Counts for every step, or a cleanup error with those counts.
 * @yields Clock reads, database requests and file store requests.
 */
export const clean = Effect.fnUntraced(function* <T>(
  db: BaseSQLiteDatabase<"async", T>,
  files: Files,
) {
  const now = yield* Clock.currentTimeMillis;
  const at = new Date(now);
  const before = now - DAY_MS;
  const reportCutoff = new Date(now - CLOSED_REPORT_RETENTION_MS);
  const deleted = { deleted: sql<number>`1` };
  const counts = yield* Effect.all({
    sessions: tally(
      ask(() =>
        db
          .delete(session)
          .where(lt(session.expiresAt, at))
          .returning(deleted)
          .all(),
      ),
    ),
    cliSessions: tally(
      ask(() =>
        db
          .delete(cliSession)
          .where(lt(cliSession.expiresAt, at))
          .returning(deleted)
          .all(),
      ),
    ),
    deviceCodes: tally(
      ask(() =>
        db
          .delete(deviceCode)
          .where(lt(deviceCode.expiresAt, at))
          .returning(deleted)
          .all(),
      ),
    ),
    verifications: tally(
      ask(() =>
        db
          .delete(verification)
          .where(lt(verification.expiresAt, at))
          .returning(deleted)
          .all(),
      ),
    ),
    rateLimits: tally(
      ask(() =>
        db
          .delete(rateLimit)
          .where(lt(rateLimit.lastRequest, before))
          .returning(deleted)
          .all(),
      ),
    ),
    addressHolds: tally(
      ask(() =>
        db
          .delete(heldAddress)
          .where(lte(heldAddress.until, at))
          .returning(deleted)
          .all(),
      ),
    ),
    reports: tally(
      ask(() =>
        db
          .delete(report)
          .where(lte(report.closedAt, reportCutoff))
          .returning(deleted)
          .all(),
      ),
    ),
    visits: tally(
      ask(() =>
        db
          .delete(visit)
          .where(lt(visit.day, visitDay(now, VISIT_RETENTION_DAYS - 1)))
          .returning(deleted)
          .all(),
      ),
    ),
    pictureRegistrations: tally(
      ask(async () => {
        await db
          .update(picture)
          .set({
            unusedSince: sql`case when ${picture.unusedSince} is null then ${now} end`,
          })
          .where(
            sql`(${picture.unusedSince} is null) = ${pictureUnused}`,
          )
          .run();
        const cutoff = new Date(now - unusedPictureRetentionMs);
        return db
          .delete(picture)
          .where(and(lte(picture.unusedSince, cutoff), pictureUnused))
          .returning(deleted)
          .all();
      }),
    ),
    pages: prune(files, before, {
      prefix: "pages/",
      name: (key) => PAGE_RELEASE_PATTERN.exec(key)?.[1],
      live: (names) =>
        ask(() =>
          db
            .select({ name: site.published })
            .from(site)
            .where(inArray(site.published, namesIn(names)))
            .all(),
        ),
    }),
    pictures: prune(files, before, {
      prefix: "media/",
      name: (key) => key.slice("media/".length),
      live: (names) =>
        ask(() =>
          db
            .select({ name: picture.name })
            .from(picture)
            .where(inArray(picture.name, namesIn(names)))
            .all(),
        ),
    }),
  });
  if (Object.values(counts).some(({ failed }) => failed > 0)) {
    return yield* new CleanupFailed({ counts });
  }
  return counts;
});
