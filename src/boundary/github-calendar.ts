import { err, ok, ResultAsync } from "neverthrow";
import { z } from "zod";
import { isCalendar } from "../lib/content/calendar.ts";

const GITHUB_GRAPHQL_URL = "https://api.github.com/graphql";
const REQUEST_TIMEOUT_MS = 5000;
const UNAVAILABLE = "GitHub contributions unavailable.";
const level = z.enum([
  "NONE",
  "FIRST_QUARTILE",
  "SECOND_QUARTILE",
  "THIRD_QUARTILE",
  "FOURTH_QUARTILE",
]);
const day = z.object({ date: z.iso.date(), contributionLevel: level });
const person = z.object({
  login: z.string().regex(/^[a-z\d](?:-?[a-z\d]){0,38}$/i),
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
 * @returns Login and compact calendar, or a generic failure.
 */
export function parseGithubCalendar(doc: unknown) {
  const { data } = envelope.safeParse(doc);
  const user = data?.data.viewer ?? data?.data.user;
  if (user === undefined) {
    return err(UNAVAILABLE);
  }
  const { contributionCalendar: row } = user.contributionsCollection;
  const days = row.weeks.flatMap((week) => week.contributionDays);
  const graph = {
    total: row.totalContributions,
    days: days.map((day) =>
      level.options.indexOf(day.contributionLevel),
    ),
    from: days[0]?.date,
  };
  return isCalendar(graph)
    ? ok({ login: user.login, calendar: graph })
    : err(UNAVAILABLE);
}

/**
 * Request one calendar without exposing credentials on failure.
 *
 * @param token - GitHub access token for this request.
 * @param login - Folder owner's login. Omit for a signed-in viewer.
 * @returns A pending result with login and calendar, or a safe error.
 */
export function requestCalendar(token: string, login?: string) {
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
    const doc: unknown = res.ok ? await res.json() : undefined;
    return parseGithubCalendar(doc);
  });
  return ResultAsync.fromPromise(req, () => UNAVAILABLE).andThen(
    (graph) => graph,
  );
}
