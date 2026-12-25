import { and, eq } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { Clock, Data, Effect, Option } from "effect";
import type { Result } from "neverthrow";
import { z } from "zod";
import type { CalendarFailure } from "../../boundary/github-calendar";
import { parseJson } from "../../boundary/json";
import type { GithubRepo } from "../../boundary/github";
import { isOwnerGithub } from "../../boundary/github-snapshot";
import type { GithubSnapshot } from "../../boundary/github-snapshot";
import type { GithubIdentity } from "../../lib/content/github";
import { ask } from "./failures";
import { account, github } from "./schema";

const GITHUB_CACHE_MS = 60 * 60 * 1000;
const REFRESH_CLAIM_MS = 60 * 1000;
const REFRESH_RETRY_MS = 10 * 60 * 1000;
const REFRESH_TIMEOUT_SEC = 30;
const snapshotSchema =
  z.custom<GithubSnapshot<GithubRepo>>(isOwnerGithub);

const NONE = { state: "none" } satisfies GithubIdentity;
const UNAVAILABLE = { state: "unavailable" } satisfies GithubIdentity;

type CachedState =
  | typeof UNAVAILABLE
  | {
      state: "known";
      login: string;
      snapshot: GithubSnapshot<GithubRepo> | undefined;
    };

export type GithubConnection = typeof NONE | CachedState;

type RequestGithub = (
  userId: string,
  accountId: string,
) => PromiseLike<Result<GithubSnapshot<GithubRepo>, CalendarFailure>>;

type Cached = typeof github.$inferSelect;
type Claim = Pick<Cached, "userId" | "accountId" | "readAt">;

class GithubReadError extends Data.TaggedError("GithubReadError") {}

function stateOf(row: Cached | null): CachedState {
  if (row === null || row.login === null) {
    return UNAVAILABLE;
  }
  const res = parseJson(row.snapshot ?? "", snapshotSchema);
  return {
    state: "known",
    login: row.login,
    snapshot: res.isOk() ? res.value : undefined,
  };
}

const atClaim = (row: Claim) =>
  and(
    eq(github.userId, row.userId),
    eq(github.accountId, row.accountId),
    eq(github.readAt, row.readAt),
  );

/**
 * Coordinate refreshes for one GitHub connection across requests.
 *
 * @param database - Function that supplies a SQLite connection.
 * @param request - Fetcher that uses a selected GitHub account row.
 * @returns A reader whose visitor mode requires a stored login.
 */
export function githubReader<TRunResult>(
  database: () => BaseSQLiteDatabase<"async", TRunResult>,
  request: RequestGithub,
) {
  function find(userId: string) {
    return ask(() =>
      database()
        .select({ accountId: account.id, saved: github })
        .from(account)
        .leftJoin(github, eq(github.accountId, account.id))
        .where(
          and(
            eq(account.userId, userId),
            eq(account.providerId, "github"),
          ),
        )
        .orderBy(account.createdAt, account.id)
        .limit(1)
        .all(),
    );
  }

  const readStored = (userId: string) =>
    find(userId).pipe(
      Effect.map(([row]) =>
        row === undefined ? NONE : stateOf(row.saved),
      ),
    );

  const claim = (row: Cached | null, next: Claim) =>
    ask(() =>
      row === null
        ? database()
            .insert(github)
            .values(next)
            .onConflictDoNothing()
            .returning({ id: github.userId })
            .all()
        : database()
            .update(github)
            .set({ readAt: next.readAt })
            .where(atClaim(row))
            .returning({ id: github.userId })
            .all(),
    );

  const refresh = Effect.fnUntraced(function* (lease: Claim) {
    const res = yield* Effect.tryPromise({
      try: () => request(lease.userId, lease.accountId),
      catch: () => new GithubReadError(),
    }).pipe(
      Effect.timeoutOption(`${REFRESH_TIMEOUT_SEC} seconds`),
      Effect.orElseSucceed(Option.none),
    );
    const reply: Awaited<ReturnType<RequestGithub>> | undefined =
      Option.getOrUndefined(res);
    if (reply?.isErr() === true && reply.error === "refused") {
      const [cut] = yield* ask(() =>
        database()
          .delete(github)
          .where(atClaim(lease))
          .returning({ id: github.userId })
          .all(),
      );
      if (cut !== undefined) {
        return NONE;
      }
      return yield* readStored(lease.userId);
    }
    const now = yield* Clock.currentTimeMillis;
    const doc = reply?.isOk() === true ? reply.value : undefined;
    const next =
      doc === undefined
        ? {
            readAt: new Date(now - GITHUB_CACHE_MS + REFRESH_RETRY_MS),
          }
        : {
            login: doc.login,
            snapshot: JSON.stringify(doc),
            readAt: new Date(now),
          };
    const [set] = yield* ask(() =>
      database()
        .update(github)
        .set(next)
        .where(atClaim(lease))
        .returning()
        .all(),
    );
    if (set === undefined) {
      return yield* readStored(lease.userId);
    }
    return stateOf(set);
  });

  return Effect.fnUntraced(function* (
    userId: string,
    visitor: boolean = false,
  ) {
    const [row] = yield* find(userId);
    if (row === undefined) {
      return NONE;
    }
    const { accountId, saved } = row;
    const stale = stateOf(saved);
    if (visitor && stale.state !== "known") {
      return stale;
    }
    const now = yield* Clock.currentTimeMillis;
    if (
      saved !== null &&
      now - saved.readAt.getTime() < GITHUB_CACHE_MS
    ) {
      return stale;
    }
    // claims encode expiry in readAt and preserve cached identity.
    const lease = {
      userId,
      accountId,
      readAt: new Date(now - GITHUB_CACHE_MS + REFRESH_CLAIM_MS),
    };
    const [won] = yield* claim(saved, lease);
    if (won === undefined) {
      return yield* readStored(userId);
    }
    return yield* refresh(lease);
  });
}
