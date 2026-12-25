import { err, ok, ResultAsync } from "neverthrow";

const GITHUB_USERS_API = "https://api.github.com/users";
const GITHUB_WEB_ROOT = "https://github.com/";
export const GITHUB_PAGE_SIZE = 100;

const requests = new Map<string, ResultAsync<unknown, string>>();

/**
 * Share one public request per path across page features.
 *
 * @param path - Path after `/users/`, with encoded segments.
 * @param matches - Function that validates a successful response body.
 * @returns Checked response body or a fetch, JSON or shape error. A
 * failed request is forgotten, and a next call asks again.
 */
export function requestGithub<T>(
  path: string,
  matches: (doc: unknown) => doc is T,
) {
  const req =
    requests.get(path) ??
    ResultAsync.fromPromise(
      fetch(`${GITHUB_USERS_API}/${path}`, { priority: "low" }).then(
        async (res) => {
          const doc: unknown = await res.json();
          return res.ok ? doc : undefined;
        },
      ),
      String,
    );
  requests.set(path, req);
  return req
    .andThen((doc) =>
      matches(doc) ? ok(doc) : err("unexpected answer"),
    )
    .orTee(() => {
      requests.delete(path);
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
