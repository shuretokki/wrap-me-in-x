export const CALENDAR_FILE = "github.json";
export const GITHUB_LOGIN_HEADER = "x-github-login";
// 53 whole weeks, because GitHub starts on a Sunday.
const MAX_CALENDAR_DAYS = 371;
const MAX_LEVEL = 4;

/** A year of public activity, as our pages read it. */
export interface Calendar {
  total: number;
  /** One level from 0 to 4 per day, oldest first. */
  days: Array<number>;
  /** First day, as YYYY-MM-DD. */
  from: string;
}

interface CalendarReply {
  total?: unknown;
  days?: unknown;
  from?: unknown;
}

const isWhole = (val: unknown, max: number) =>
  typeof val === "number" &&
  Number.isInteger(val) &&
  val >= 0 &&
  val <= max;

function isDay(val: unknown) {
  if (typeof val !== "string" || !/^\d{4}-\d\d-\d\d$/.test(val)) {
    return false;
  }
  const at = Date.parse(val);
  return (
    Number.isFinite(at) && new Date(at).toISOString().startsWith(val)
  );
}

/**
 * Check a calendar without a schema library, which visitors would load.
 *
 * @param doc - Parsed JSON from our server, a build or GitHub.
 * @returns True for a calendar of 1 to 371 days.
 */
export function isCalendar(doc: unknown): doc is Calendar {
  if (typeof doc !== "object" || doc === null) {
    return false;
  }
  const { total, days, from }: CalendarReply = doc;
  return (
    isWhole(total, Number.MAX_SAFE_INTEGER) &&
    isDay(from) &&
    Array.isArray(days) &&
    days.length > 0 &&
    days.length <= MAX_CALENDAR_DAYS &&
    days.every((day) => isWhole(day, MAX_LEVEL))
  );
}
