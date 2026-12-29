import { and, eq, exists, gt, lte, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { Effect } from "effect";
import { z } from "zod";
import { checkProfileField, draftChange } from "#boundary/cli.ts";
import { parseJson } from "#boundary/json.ts";
import { maxDraftKb } from "#service/site-draft.ts";
import { ask, readJson, Refusal } from "./failures";
import { cliSession, site } from "./schema";

const storedDraft = z.looseObject({
  profile: z.record(z.string(), z.unknown()),
});
const conflictMessage =
  "Studio saved a newer draft. Run show and try again.";
const databaseTimeMs = sql`unixepoch('subsecond') * 1000`;

/**
 * Find a terminal session without refreshing its expiry.
 *
 * @param database - Store for terminal sessions.
 * @param token - Validated terminal credential.
 * @returns Session ID and account ID, or undefined if no active session matches.
 */
export function findCliSession<T>(
  database: BaseSQLiteDatabase<"async", T>,
  token: string,
) {
  return database
    .select({ id: cliSession.id, userId: cliSession.userId })
    .from(cliSession)
    .where(
      and(
        eq(cliSession.token, token),
        gt(cliSession.expiresAt, databaseTimeMs),
      ),
    )
    .limit(1)
    .then(([row]) => row);
}

type Session = NonNullable<Awaited<ReturnType<typeof findCliSession>>>;

/**
 * Check terminal session ownership and expiry inside a write.
 *
 * @param db - Store for terminal sessions.
 * @param session - Session that started this request.
 * @returns A condition for a guarded update.
 */
export function activeSession<T>(
  db: BaseSQLiteDatabase<"async", T>,
  session: Session,
) {
  return exists(
    db
      .select({ id: cliSession.id })
      .from(cliSession)
      .where(
        and(
          eq(cliSession.id, session.id),
          eq(cliSession.userId, session.userId),
          gt(cliSession.expiresAt, databaseTimeMs),
        ),
      ),
  );
}

/**
 * Check that a terminal session is active when reading its draft.
 *
 * If a draft is absent, its documents are null and its revision is zero.
 * If stored documents are invalid, return null documents with their revision.
 *
 * @param database - Store for drafts.
 * @param session - Validated terminal session.
 * @returns An effect with a draft and revision, a 401 refusal, or a storage error.
 */
export function readCliDraft<T>(
  database: BaseSQLiteDatabase<"async", T>,
  session: Session,
) {
  return ask(() =>
    database
      .select({ draft: site.draft, revision: site.revision })
      .from(cliSession)
      .leftJoin(site, eq(site.userId, cliSession.userId))
      .where(
        and(
          eq(cliSession.id, session.id),
          eq(cliSession.userId, session.userId),
          gt(cliSession.expiresAt, databaseTimeMs),
        ),
      )
      .limit(1),
  ).pipe(
    Effect.flatMap(([row]) => {
      if (row === undefined) {
        return Effect.fail(
          new Refusal({
            status: 401,
            message: "Run wrap-me-in-x login.",
          }),
        );
      }
      return Effect.succeed({
        docs: parseJson(row.draft ?? "", storedDraft).unwrapOr(null),
        revision: row.revision ?? 0,
      });
    }),
  );
}

/**
 * Update a field only with an active session and a matching revision.
 *
 * If a change exceeds Studio's draft limit, keep draft and revision.
 *
 * @param database - Store for terminal sessions and drafts.
 * @param session - Validated terminal session.
 * @param request - JSON request containing a field, value and revision.
 * @returns An effect with a new revision, a refusal, or a storage error.
 */
export function saveCliField<T>(
  database: BaseSQLiteDatabase<"async", T>,
  session: Session,
  request: Request,
) {
  return Effect.gen(function* () {
    const { field, value, revision } = yield* readJson(
      request,
      draftChange,
      maxDraftKb,
    );
    const text = checkProfileField(field, value);
    if (!text.success) {
      return yield* new Refusal({
        status: 400,
        message: `Invalid profile ${field}.`,
      });
    }
    const path = `$.profile.${field}`;
    const draft =
      text.data === undefined
        ? sql`json_remove(${site.draft}, ${path})`
        : sql`json_set(${site.draft}, ${path}, ${text.data})`;
    const matches = and(
      eq(site.userId, session.userId),
      eq(site.revision, revision),
      activeSession(database, session),
    );
    const size = sql`length(cast(${draft} as blob))`; // bytes
    const limit = maxDraftKb * 1000; // bytes
    const changed = yield* ask(() =>
      database
        .update(site)
        .set({ draft, revision: revision + 1 })
        .where(and(matches, lte(size, limit)))
        .returning({ revision: site.revision }),
    );
    if (changed[0] === undefined) {
      const [row] = yield* ask(() =>
        database
          .select({ id: site.id })
          .from(site)
          .where(and(matches, gt(size, limit)))
          .limit(1),
      );
      if (row !== undefined) {
        return yield* new Refusal({
          status: 413,
          message: "This draft is too large.",
        });
      }
      return yield* new Refusal({
        status: 409,
        message: conflictMessage,
      });
    }
    return changed[0];
  });
}
