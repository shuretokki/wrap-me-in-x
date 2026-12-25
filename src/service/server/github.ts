import { and, eq } from "drizzle-orm";
import { Clock, Data, Effect } from "effect";
import { z } from "zod";
import { requestCalendar } from "../../boundary/github-calendar";
import { parseJson } from "../../boundary/json";
import { isCalendar } from "../../lib/content/calendar";
import type { Calendar } from "../../lib/content/calendar";
import { auth } from "./auth";
import { database } from "./database";
import { ask } from "./failures";
import { account, github } from "./schema";

const CALENDAR_CACHE_MS = 6 * 60 * 60 * 1000;
const RETRY_MS = 10 * 60 * 1000;
const GITHUB_PROVIDER = "github";

const calendarSchema = z.custom<Calendar>(isCalendar);

class GithubError extends Data.TaggedError("GithubError") {}

const refresh = Effect.fnUntraced(function* (
  userId: string,
  accountId: string,
) {
  const token = yield* Effect.tryPromise({
    try: () =>
      auth().api.getAccessToken({ body: { accountId, userId } }),
    catch: () => new GithubError(),
  });
  const { accessToken } = token;
  if (accessToken === "") {
    return yield* new GithubError();
  }
  const res = yield* Effect.tryPromise({
    try: () => requestCalendar(accessToken),
    catch: () => new GithubError(),
  });
  return res.isOk() ? res.value : yield* new GithubError();
});

/**
 * Read a connected account's login and contributions.
 *
 * Reuse one connection's saved calendar for six hours.
 *
 * @param userId - ID of a user who may have a GitHub connection.
 * @returns An effect with a login and calendar, or null if unavailable.
 */
export const readGithub = Effect.fnUntraced(function* (userId: string) {
  const row = yield* ask(() =>
    database()
      .select({ accountId: account.id, saved: github })
      .from(account)
      .leftJoin(github, eq(github.accountId, account.id))
      .where(
        and(
          eq(account.userId, userId),
          eq(account.providerId, GITHUB_PROVIDER),
        ),
      )
      .orderBy(account.createdAt, account.id)
      .get(),
  );
  if (row === undefined) {
    return null;
  }
  const { accountId, saved } = row;
  const graph = parseJson(saved?.calendar ?? "", calendarSchema);
  const stale =
    saved !== null && graph.isOk()
      ? { login: saved.login, calendar: graph.value }
      : null;
  const now = yield* Clock.currentTimeMillis;
  if (
    saved !== null &&
    stale !== null &&
    now - saved.readAt.getTime() < CALENDAR_CACHE_MS
  ) {
    return stale;
  }
  const fresh = yield* refresh(userId, accountId).pipe(Effect.option);
  if (fresh._tag === "None") {
    // visitors would otherwise repeat a failing request each time.
    const readAt = new Date(now - CALENDAR_CACHE_MS + RETRY_MS);
    yield* ask(() =>
      database()
        .update(github)
        .set({ readAt })
        .where(eq(github.userId, userId))
        .run(),
    );
    return stale;
  }
  const set = {
    accountId,
    login: fresh.value.login,
    calendar: JSON.stringify(fresh.value.calendar),
    readAt: new Date(yield* Clock.currentTimeMillis),
  };
  yield* ask(() =>
    database()
      .insert(github)
      .values({ userId, ...set })
      .onConflictDoUpdate({ target: github.userId, set })
      .run(),
  );
  return fresh.value;
});

/**
 * Look up a verified login if a profile names a GitHub account.
 *
 * @param userId - ID of a user who may have a GitHub connection.
 * @param profileLogin - GitHub login in a draft profile, if present.
 * @returns An effect with a verified login, or undefined if absent.
 */
export function verifiedGithubLogin(
  userId: string,
  profileLogin?: string,
) {
  return profileLogin === undefined
    ? Effect.succeed(undefined)
    : readGithub(userId).pipe(Effect.map((row) => row?.login));
}
