import { err, ok, okAsync, Result, ResultAsync } from "neverthrow";
import type { CalendarFailure } from "./github-calendar";
import {
  readPreference,
  removePreference,
  writePreference,
} from "./preferences";

const GITHUB_USERS_API = "https://api.github.com/users";
const GITHUB_WEB_ROOT = "https://github.com/";
export const GITHUB_PAGE_SIZE = 100;

type StorageKey = `github:${string}`;

const requests = new Map<
  string,
  { at: number; req: ResultAsync<unknown, string> }
>();
const GITHUB_CACHE_MS = 60 * 60 * 1000;
const GITHUB_TIMEOUT_MS = 5000;

const isFresh = (at: number, now: number) =>
  at > 0 && at <= now && now - at < GITHUB_CACHE_MS;

function requestWithToken<T>(
  path: string,
  matches: (doc: unknown) => doc is T,
  token: string,
): ResultAsync<T, string> {
  return ResultAsync.fromPromise(
    fetch(`${GITHUB_USERS_API}/${path}`, {
      headers: {
        authorization: `Bearer ${token}`,
        "user-agent": "Wrap-Me-in-X",
      },
      redirect: "error",
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    }).then(async (res) => {
      if (res.status === 401) {
        return err<T, CalendarFailure>("refused");
      }
      const doc: unknown = res.ok ? await res.json() : undefined;
      return matches(doc)
        ? ok(doc)
        : err<T, CalendarFailure>("unavailable");
    }),
    (): CalendarFailure => "unavailable",
  ).andThen((res) => res);
}

function readSaved<T>(
  path: string,
  matches: (doc: unknown) => doc is T,
  now: number,
) {
  const key: StorageKey = `github:${path}`;
  const at = Number(readPreference(key));
  if (!isFresh(at, now)) {
    return undefined;
  }
  const read = Result.fromThrowable(() => {
    const doc: unknown = JSON.parse(
      readPreference(`${key}:${at}`) ?? "null",
    );
    return matches(doc) ? doc : undefined;
  });
  return read().unwrapOr(undefined);
}

function saveAnswer(path: string, at: number, doc: unknown) {
  const key: StorageKey = `github:${path}`;
  const saved = Number(readPreference(key));
  if (saved === at || (isFresh(saved, Date.now()) && saved > at)) {
    return;
  }
  if (saved > 0) {
    removePreference(`${key}:${saved}`);
  }
  if (writePreference(`${key}:${at}`, JSON.stringify(doc)).isOk()) {
    writePreference(key, String(at));
  }
}

function askOnce(path: string, now: number) {
  const old = requests.get(path);
  if (old !== undefined && isFresh(old.at, now)) {
    return old;
  }
  const req = ResultAsync.fromPromise(
    fetch(`${GITHUB_USERS_API}/${path}`, { priority: "low" }).then(
      async (res) => {
        const doc: unknown = await res.json();
        return res.ok ? doc : undefined;
      },
    ),
    String,
  );
  const next = { at: now, req };
  requests.set(path, next);
  return next;
}

/**
 * Share one public request per path across page features.
 *
 * @param path - Path after `/users/`, with encoded segments.
 * @param matches - Function that validates a successful response body.
 * @param token - Server credential for an uncached request.
 * @returns Checked response body or a fetch, JSON or shape error. A
 * failed request is forgotten, and a next call asks again.
 */
export function requestGithub<T>(
  path: string,
  matches: (doc: unknown) => doc is T,
  token?: string,
): ResultAsync<T, string> {
  if (token !== undefined) {
    return requestWithToken(path, matches, token);
  }
  const now = Date.now();
  const saved = readSaved(path, matches, now);
  if (saved !== undefined) {
    return okAsync(saved);
  }
  const entry = askOnce(path, now);
  const isLatest = () => requests.get(path) === entry;
  return entry.req
    .andThen((doc) => {
      if (!matches(doc)) {
        return err("unexpected answer");
      }
      if (isLatest()) {
        saveAnswer(path, entry.at, doc);
      }
      return ok(doc);
    })
    .orTee(() => {
      if (isLatest()) {
        requests.delete(path);
      }
    });
}

/**
 * Check a count from a public GitHub response.
 *
 * @param val - Number received in a GitHub response.
 * @returns True for a whole number of zero or more.
 */
export function isCount(val: unknown): val is number {
  return typeof val === "number" && Number.isInteger(val) && val >= 0;
}

/**
 * Check a moment from a public GitHub response.
 *
 * @param val - Date received in a GitHub response.
 * @returns True for a full ISO date with a time.
 */
export function isDate(val: unknown): val is string {
  return (
    typeof val === "string" &&
    /^\d{4}-(?:0[1-9]|1[0-2])-\d{2}T/.test(val) &&
    Number.isFinite(Date.parse(val))
  );
}

/**
 * Check an external link from a public GitHub response.
 *
 * @param url - Link received in a GitHub response.
 * @returns True if a link starts with `https://github.com/` and parses
 * to GitHub's web origin.
 */
export function isGithubUrl(url: unknown): url is string {
  return (
    typeof url === "string" &&
    url.startsWith(GITHUB_WEB_ROOT) &&
    URL.parse(url)?.origin === "https://github.com"
  );
}

/**
 * Build a public link to an account or one of its projects.
 *
 * @param path - User name, or an owner and a project such as `robin/is`.
 * @returns Address on github.com, with each segment encoded.
 */
export function githubUrl(path: string) {
  const parts = path.split("/").map(encodeURIComponent);
  return `${GITHUB_WEB_ROOT}${parts.join("/")}`;
}
