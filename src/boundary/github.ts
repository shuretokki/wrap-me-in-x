import { err, ok, ResultAsync } from "neverthrow";

const API = "https://api.github.com/users";

export interface GithubCounts {
  followers: number;
  following: number;
  /** Stars by repository URL in lower case. */
  stars: ReadonlyMap<string, number>;
}

interface Repo {
  html_url: string;
  stargazers_count: number;
}

function isCount(val: unknown): val is number {
  return typeof val === "number" && Number.isInteger(val) && val >= 0;
}

function isAccount(
  doc: unknown,
): doc is Pick<GithubCounts, "followers" | "following"> {
  return (
    typeof doc === "object" &&
    doc !== null &&
    "followers" in doc &&
    isCount(doc.followers) &&
    "following" in doc &&
    isCount(doc.following)
  );
}

function isRepo(doc: unknown): doc is Repo {
  return (
    typeof doc === "object" &&
    doc !== null &&
    "html_url" in doc &&
    typeof doc.html_url === "string" &&
    "stargazers_count" in doc &&
    isCount(doc.stargazers_count)
  );
}

function isRepoList(doc: unknown): doc is Array<Repo> {
  return Array.isArray(doc) && doc.every(isRepo);
}

// refusals carry a JSON message, which fails each shape check.
function get<T>(path: string, matches: (doc: unknown) => doc is T) {
  return ResultAsync.fromPromise<unknown, string>(
    fetch(`${API}/${path}`, { priority: "low" }).then((res) =>
      res.json(),
    ),
    String,
  ).andThen((doc) =>
    matches(doc) ? ok(doc) : err("unexpected answer"),
  );
}

/**
 * Read public counts for one GitHub account.
 *
 * GitHub allows 60 of these requests per hour for each network
 * address, and one call sends two.
 *
 * @param user - GitHub user name.
 * @returns Counts with stars for up to 100 recently pushed
 * repositories, or a message if either request fails.
 */
export function readGithubCounts(user: string) {
  return ResultAsync.combine([
    get(user, isAccount),
    get(`${user}/repos?per_page=100&sort=pushed`, isRepoList),
  ]).map(([{ followers, following }, repos]): GithubCounts => ({
    followers,
    following,
    stars: new Map(
      repos.map((el) => [
        el.html_url.toLowerCase(),
        el.stargazers_count,
      ]),
    ),
  }));
}
