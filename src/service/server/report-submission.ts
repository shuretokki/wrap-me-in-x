import { and, eq, isNotNull, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { Clock, Effect } from "effect";
import type { ReportSubmission } from "#service/report-form.ts";
import { ask } from "./failures";
import { report, site } from "./schema";

const DAY_MS = 86_400_000;
const MAX_OPEN_REPORTS_PER_ADDRESS = 20;
const MAX_DAILY_REPORTS = 200;

/**
 * Save a report for a published page within both submission limits.
 *
 * @param db - Store for sites and reports.
 * @param form - Checked report fields.
 * @returns Saved, missing page, or limit reached. A failed query
 * returns a store error.
 */
export const submitReport = Effect.fnUntraced(function* <T>(
  db: BaseSQLiteDatabase<"async", T>,
  form: ReportSubmission,
) {
  const now = yield* Clock.currentTimeMillis;
  const { address, kind, details, name, email } = form;
  const live = and(
    eq(site.address, address),
    isNotNull(site.published),
  );
  const rows = yield* ask(() =>
    db.all(sql`
    insert into ${report}
      (id, address, user_id, kind, details, name, email, created_at)
    select ${crypto.randomUUID()}, ${site.address}, ${site.userId},
      ${kind}, ${details}, ${name === "" ? null : name}, ${email === "" ? null : email}, ${now}
    from ${site}
    where ${live}
      and (select count(*) from ${report} where closed_at is null
        and address = ${address}) < ${MAX_OPEN_REPORTS_PER_ADDRESS}
      and (select count(*) from ${report}
        where created_at > ${now - DAY_MS}) < ${MAX_DAILY_REPORTS}
    returning id
  `),
  );
  if (rows.length > 0) {
    return "saved";
  }
  const [row] = yield* ask(() =>
    db.select({ id: site.id }).from(site).where(live).all(),
  );
  return row === undefined ? "missing" : "limited";
});
