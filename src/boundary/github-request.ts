import { err, ok, ResultAsync } from "neverthrow";

const GITHUB_USERS_API = "https://api.github.com/users";
const GITHUB_WEB_ROOT = "https://github.com/";
export const GITHUB_PAGE_SIZE = 100;

interface CachedRequest {
  reply: ResultAsync<unknown, string>;
  failed: boolean;
}

const requests = new Map<string, CachedRequest>();

/**
 * Share one public request per path across page features.
 *
 * @param path - Path after `/users/`, with encoded segments.
 * @param matches - Function that validates a successful response body.
 * @param retry - If true, replace a failed request.
 * @returns Checked response body or a fetch, JSON or shape error.
 */
export function requestGithub<T>(
  path: string,
  matches: (doc: unknown) => doc is T,
  retry = false,
) {
  let req = requests.get(path);
  if (req === undefined || (retry && req.failed)) {
    const reply = ResultAsync.fromPromise(
      fetch(`${GITHUB_USERS_API}/${path}`, { priority: "low" }).then(
        async (res) => {
          const doc: unknown = await res.json();
          return res.ok ? doc : undefined;
        },
      ),
      String,
    );
    req = { reply, failed: false };
    requests.set(path, req);
  }
  const hit = req;
  return hit.reply
    .andThen((doc) =>
      matches(doc) ? ok(doc) : err("unexpected answer"),
    )
    .orTee(() => {
      hit.failed = true;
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
 * Build a public account link with an encoded path segment.
 *
 * @param user - GitHub user name.
 * @returns Address on github.com.
 */
export function githubAccountUrl(user: string) {
  return `${GITHUB_WEB_ROOT}${encodeURIComponent(user)}`;
}
