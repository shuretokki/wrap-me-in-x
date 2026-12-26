import {
  and,
  asc,
  desc,
  eq,
  exists,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import type { BatchItem, BatchResponse } from "drizzle-orm/batch";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { Clock, Effect } from "effect";
import type { CloseReport } from "#boundary/api-contract.ts";
import { ask, Refusal } from "./failures";
import { dropPublication, unpublishSite } from "./leave";
import { runsSetup } from "./owner";
import { account, block, report, site } from "./schema";

const MAX_CLOSED_REPORTS = 50;
const MODERATION_OK = { ok: true } as const;
const NO_OPEN_REPORT = "Nobody has an open report with this ID.";
const ACCOUNT_GONE =
  "This account is gone. You can only dismiss its report.";

type ReviewStore<T> = BaseSQLiteDatabase<"async", T> & {
  batch<
    U extends BatchItem<"sqlite">,
    B extends Readonly<[U, ...Array<U>]>,
  >(
    statements: B,
  ): Promise<BatchResponse<B>>;
};

/**
 * List open and recent closed reports and current blocks.
 *
 * @param db - Store for reports, sites and blocks.
 * @returns Open reports oldest first, up to 50 closed reports newest
 * first, and blocks newest first. A failed read returns a store error.
 */
export const readReports = Effect.fnUntraced(function* <T>(
  db: BaseSQLiteDatabase<"async", T>,
) {
  const fields = {
    id: report.id,
    address: report.address,
    kind: report.kind,
    details: report.details,
    name: report.name,
    email: report.email,
    createdAt: report.createdAt,
    closedAt: report.closedAt,
    outcome: report.outcome,
    reason: report.reason,
    live: sql<boolean>`${site.published} is not null`.mapWith(Boolean),
  };
  const closed = db
    .select({ id: report.id })
    .from(report)
    .where(isNotNull(report.closedAt))
    .orderBy(
      desc(report.closedAt),
      asc(report.createdAt),
      asc(report.id),
    )
    .limit(MAX_CLOSED_REPORTS);
  const [reports, blocks] = yield* Effect.all([
    ask(() =>
      db
        .select(fields)
        .from(report)
        .leftJoin(
          site,
          and(
            eq(site.userId, report.userId),
            eq(site.address, report.address),
          ),
        )
        .where(or(isNull(report.closedAt), inArray(report.id, closed)))
        .orderBy(
          asc(isNotNull(report.closedAt)),
          desc(report.closedAt),
          asc(report.createdAt),
          asc(report.id),
        )
        .all(),
    ),
    ask(() =>
      db
        .select()
        .from(block)
        .orderBy(desc(block.createdAt), asc(block.githubId))
        .all(),
    ),
  ]);
  return { reports, blocks };
});

function stillOpen(id: string) {
  return and(eq(report.id, id), isNull(report.closedAt));
}

const dismiss = Effect.fnUntraced(function* <T>(
  db: BaseSQLiteDatabase<"async", T>,
  decision: CloseReport,
  now: Date,
) {
  const [row] = yield* ask(() =>
    db
      .update(report)
      .set({
        outcome: "dismissed",
        reason: decision.reason === "" ? null : decision.reason,
        closedAt: now,
      })
      .where(stillOpen(decision.id))
      .returning({ id: report.id })
      .all(),
  );
  return row === undefined
    ? yield* new Refusal({ status: 409, message: NO_OPEN_REPORT })
    : MODERATION_OK;
});

function takeDown<T>(
  db: ReviewStore<T>,
  userId: string,
  review: {
    decision: Exclude<CloseReport, { outcome: "dismissed" }>;
    now: Date;
    githubId?: string | undefined;
  },
) {
  const {
    now,
    githubId,
    decision: { id, outcome, reason },
  } = review;
  const pending = and(stillOpen(id), eq(report.userId, userId));
  const open = exists(
    db.select({ id: report.id }).from(report).where(pending),
  );
  return unpublishSite(db, userId, {
    notice: reason,
    open,
    async apply(write, own) {
      // close each report right after its site update.
      // changes() reads only that preceding write.
      const close = db
        .update(report)
        .set({ outcome, reason, closedAt: now })
        .where(and(pending, sql`changes() = 1`));
      if (githubId === undefined) {
        const [done] = await db.batch([write, close]);
        return done;
      }
      const rows = db
        .select({
          githubId: sql<string>`${githubId}`.as("github_id"),
          reason: sql<string>`${reason}`.as("reason"),
          createdAt: sql<number>`${now.getTime()}`.as("created_at"),
        })
        .from(site)
        .where(
          and(
            eq(site.id, own.id),
            eq(site.generation, own.generation),
            open,
          ),
        );
      const add = db.insert(block).select(rows).onConflictDoNothing();
      const [, done] = await db.batch([add, write, close]);
      return done;
    },
  });
}

/**
 * Apply a decision to a report and its original account.
 *
 * @param deps - Database, file store and setup owner ID.
 * @param decision - Checked decision about one open report.
 * @returns Confirmation, a refusal, or a database error.
 */
export const closeReport = Effect.fnUntraced(function* <T>(
  deps: {
    db: ReviewStore<T>;
    files: Parameters<typeof dropPublication>[0];
    owner: string;
  },
  decision: CloseReport,
) {
  const { db, files, owner } = deps;
  const { id, outcome } = decision;
  const now = new Date(yield* Clock.currentTimeMillis);
  if (outcome === "dismissed") {
    return yield* dismiss(db, decision, now);
  }
  const [row] = yield* ask(() =>
    db
      .select({ userId: report.userId })
      .from(report)
      .where(stillOpen(id))
      .all(),
  );
  if (row === undefined) {
    return yield* new Refusal({ status: 404, message: NO_OPEN_REPORT });
  }
  const { userId } = row;
  if (userId === null) {
    return yield* new Refusal({ status: 409, message: ACCOUNT_GONE });
  }
  if (yield* runsSetup(db, userId, owner)) {
    return yield* new Refusal({
      status: 400,
      message: "You can only dismiss a report about your own account.",
    });
  }
  const [github] =
    outcome === "blocked"
      ? yield* ask(() =>
          db
            .select({ id: account.accountId })
            .from(account)
            .where(
              and(
                eq(account.userId, userId),
                eq(account.providerId, "github"),
              ),
            )
            .orderBy(asc(account.id))
            .limit(1)
            .all(),
        )
      : [];
  if (outcome === "blocked" && github === undefined) {
    return yield* new Refusal({
      status: 409,
      message: "This account has no GitHub connection to block.",
    });
  }
  const own = yield* takeDown(db, userId, {
    decision,
    now,
    githubId: github?.id,
  });
  if (own === undefined) {
    return yield* new Refusal({
      status: 409,
      message: "This report or account changed. Reload and try again.",
    });
  }
  yield* dropPublication(files, own.published).pipe(Effect.ignore);
  return MODERATION_OK;
});

/**
 * Restore a GitHub account's ability to publish.
 *
 * @param db - Store for publishing blocks.
 * @param githubId - GitHub account number to unblock.
 * @returns Confirmation even if no block exists, or a store error.
 */
export function unblock<T>(
  db: BaseSQLiteDatabase<"async", T>,
  githubId: string,
) {
  return ask(() =>
    db
      .delete(block)
      .where(eq(block.githubId, githubId))
      .returning({ id: block.githubId })
      .all(),
  ).pipe(Effect.as(MODERATION_OK));
}
