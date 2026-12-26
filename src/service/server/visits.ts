import { and, eq, gte, lte, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { Clock, Effect } from "effect";
import { isBot } from "isbot";
import { ask } from "./failures";
import { visit } from "./schema";

export const VISIT_RETENTION_DAYS = 30;
const WEEK_DAYS = 7;

/**
 * Format a UTC date for comparison with stored visit dates.
 *
 * @param at - Time in milliseconds since Unix epoch.
 * @param daysAgo - Number of UTC days to subtract.
 * @returns A date in YYYY-MM-DD form.
 */
export function visitDay(at: number, daysAgo = 0) {
  const day = new Date(at);
  day.setUTCDate(day.getUTCDate() - daysAgo);
  return day.toISOString().slice(0, 10);
}

function fromSameAddress(req: Request, addr: string) {
  const ref = URL.parse(req.headers.get("referer") ?? "");
  return (
    ref !== null &&
    ref.origin === new URL(req.url).origin &&
    ref.pathname.split("/")[1] === addr
  );
}

/**
 * Check whether a request represents a visit to a published site.
 *
 * @param request - Request for a published page.
 * @param address - First path segment of that site.
 * @returns Whether this request qualifies for a daily count.
 */
export function isVisit(request: Request, address: string): boolean {
  const { headers } = request;
  const dest = headers.get("sec-fetch-dest") ?? "document";
  const agent = headers.get("user-agent") ?? "";
  const prefetch = ["sec-purpose", "purpose"].some((name) =>
    (headers.get(name) ?? "").toLowerCase().includes("prefetch"),
  );
  return (
    request.method === "GET" &&
    !prefetch &&
    dest === "document" &&
    agent !== "" &&
    !isBot(agent) &&
    !fromSameAddress(request, address)
  );
}

/**
 * Add one visit to today's UTC count for a site.
 *
 * @param db - Store for daily counts.
 * @param siteId - Site that received a visit.
 * @returns Database write result or a store error.
 * @yields A clock read and a database write.
 */
export const countVisit = Effect.fnUntraced(function* <T>(
  db: BaseSQLiteDatabase<"async", T>,
  siteId: string,
) {
  const day = visitDay(yield* Clock.currentTimeMillis);
  return yield* ask(() =>
    db
      .insert(visit)
      .values({ siteId, day, visits: 1 })
      .onConflictDoUpdate({
        target: [visit.siteId, visit.day],
        set: { visits: sql`${visit.visits} + 1` },
      })
      .run(),
  );
});

/**
 * Read totals for two windows that include today in UTC.
 *
 * @param db - Store for daily counts.
 * @param siteId - Site whose totals to read.
 * @returns Totals for seven and 30 days, with zero for empty windows.
 * If a read fails, return a store error.
 * @yields A clock read and a database read.
 */
export const readVisits = Effect.fnUntraced(function* <T>(
  db: BaseSQLiteDatabase<"async", T>,
  siteId: string,
) {
  const at = yield* Clock.currentTimeMillis;
  const weekStart = visitDay(at, WEEK_DAYS - 1);
  const monthStart = visitDay(at, VISIT_RETENTION_DAYS - 1);
  const row = yield* ask(() =>
    db
      .select({
        week: sql<number>`coalesce(sum(${visit.visits})
          filter (where ${visit.day} >= ${weekStart}), 0)`,
        month: sql<number>`coalesce(sum(${visit.visits}), 0)`,
      })
      .from(visit)
      .where(
        and(
          eq(visit.siteId, siteId),
          gte(visit.day, monthStart),
          lte(visit.day, visitDay(at)),
        ),
      )
      .get(),
  );
  return row ?? { week: 0, month: 0 };
});
