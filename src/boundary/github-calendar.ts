import { err, ok, ResultAsync } from "neverthrow";
import type { Result } from "neverthrow";
import { z } from "zod";
import {
  GITHUB_LOGIN_PATTERN,
  isGithubCalendar,
} from "../lib/content/calendar.ts";
import type { GithubCalendar } from "../lib/content/calendar.ts";

const GITHUB_GRAPHQL_URL = "https://api.github.com/graphql";
const REQUEST_TIMEOUT_MS = 5000;
const UTC_DAY_MS = 86_400_000;
const UNAVAILABLE = "unavailable";
export type CalendarFailure = "refused" | "unavailable";
const level = z.enum([
  "NONE",
  "FIRST_QUARTILE",
  "SECOND_QUARTILE",
  "THIRD_QUARTILE",
  "FOURTH_QUARTILE",
]);
const day = z.object({ date: z.iso.date(), contributionLevel: level });
const person = z.object({
  login: z.string().regex(GITHUB_LOGIN_PATTERN),
  contributionsCollection: z.object({
    contributionCalendar: z.object({
      totalContributions: z.int().nonnegative(),
      weeks: z.array(z.object({ contributionDays: z.array(day) })),
    }),
  }),
});
const envelope = z.object({
  errors: z.array(z.unknown()).max(0).optional(),
  data: z.object({
    viewer: person.optional(),
    user: person.optional(),
  }),
});
const fields = `login contributionsCollection { contributionCalendar {
  totalContributions
  weeks { contributionDays { date contributionLevel } }
} }`;

/**
 * Read a contribution calendar from a GitHub GraphQL answer.
 *
 * @param doc - JSON from GitHub.
 * @returns Login and calendar, or unavailable if validation fails.
 */
export function parseGithubCalendar(
  doc: unknown,
): Result<GithubCalendar, CalendarFailure> {
  const { data } = envelope.safeParse(doc);
  const user = data?.data.viewer ?? data?.data.user;
  if (user === undefined) {
    return err(UNAVAILABLE);
  }
  const { contributionCalendar: row } = user.contributionsCollection;
  const days = row.weeks.flatMap((week) => week.contributionDays);
  const from = days[0]?.date;
  if (from === undefined) {
    return err(UNAVAILABLE);
  }
  const start = Date.parse(from);
  if (
    days.some(
      (day, i) => Date.parse(day.date) !== start + i * UTC_DAY_MS,
    )
  ) {
    return err(UNAVAILABLE);
  }
  const reply = {
    login: user.login,
    calendar: {
      total: row.totalContributions,
      days: days.map((day) =>
        level.options.indexOf(day.contributionLevel),
      ),
      from,
    },
  };
  return isGithubCalendar(reply) ? ok(reply) : err(UNAVAILABLE);
}

/**
 * Request one calendar without exposing credentials on failure.
 *
 * @param token - GitHub access token for this request.
 * @param login - Folder owner's login. Omit for a signed-in viewer.
 * @returns A pending result with a calendar, refusal, or outage state.
 */
export function requestCalendar(
  token: string,
  login?: string,
): ResultAsync<GithubCalendar, CalendarFailure> {
  const query =
    login === undefined
      ? `query { viewer { ${fields} } }`
      : `query ($login: String!) { user(login: $login) { ${fields} } }`;
  const req = fetch(GITHUB_GRAPHQL_URL, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      "user-agent": "Wrap-Me-in-X",
    },
    body: JSON.stringify({ query, variables: { login } }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    redirect: "error",
  }).then(async (res) => {
    if (res.status === 401) {
      return err<GithubCalendar, CalendarFailure>("refused");
    }
    const doc: unknown = res.ok ? await res.json() : undefined;
    return parseGithubCalendar(doc);
  });
  return ResultAsync.fromPromise(
    req,
    (): CalendarFailure => UNAVAILABLE,
  ).andThen((res) => res);
}
