export const CALENDAR_FILE = "github.json";
export const GITHUB_LOGIN_HEADER = "x-github-login";
// 53 whole weeks, because GitHub starts on a Sunday.
export const MAX_CALENDAR_DAYS = 371;
export const MAX_LEVEL = 4;

/** A year of public activity, as our pages read it. */
export interface Calendar {
  total: number;
  /** One level from 0 to 4 per day, oldest first. */
  days: Array<number>;
  /** First day, as YYYY-MM-DD. */
  from: string;
}

/** Calendar and login from one GitHub response. */
export interface GithubCalendar {
  login: string;
  calendar: Calendar;
}

export const GITHUB_LOGIN_PATTERN =
  /^[A-Za-z\d](?:-?[A-Za-z\d]){0,38}$/;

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

/**
 * Check a calendar file from a hosted page, folder or studio.
 *
 * @param doc - Parsed JSON from a calendar endpoint or file.
 * @returns True for a GitHub login and a valid calendar.
 */
export function isGithubCalendar(doc: unknown): doc is GithubCalendar {
  if (typeof doc !== "object" || doc === null) {
    return false;
  }
  const {
    login,
    calendar,
  }: {
    login?: unknown;
    calendar?: unknown;
  } = doc;
  return (
    typeof login === "string" &&
    GITHUB_LOGIN_PATTERN.test(login) &&
    isCalendar(calendar)
  );
}
