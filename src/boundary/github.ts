import { ResultAsync } from "neverthrow";
import {
  GITHUB_PAGE_SIZE,
  isCount,
  isDate,
  isGithubUrl,
  requestGithub,
} from "./github-request";

export interface GithubCounts {
  followers: number;
  following: number;
  /** Stars by repository URL in lower case. */
  stars: ReadonlyMap<string, number>;
}

export interface GithubRepo {
  name: string;
  html_url: string;
  stargazers_count: number;
  description: string | null;
  language: string | null;
  homepage: string | null;
  created_at: string;
  pushed_at: string | null;
  fork: boolean;
  archived: boolean;
}

interface Account {
  followers: number;
  following: number;
  public_repos?: number;
}

interface AccountReply {
  followers?: unknown;
  following?: unknown;
  public_repos?: unknown;
}

interface RepoDetails {
  description?: unknown;
  language?: unknown;
  homepage?: unknown;
  created_at?: unknown;
  pushed_at?: unknown;
}

interface RepoReply extends RepoDetails {
  name?: unknown;
  html_url?: unknown;
  stargazers_count?: unknown;
  fork?: unknown;
  archived?: unknown;
}

function isAccount(doc: unknown): doc is Account {
  if (typeof doc !== "object" || doc === null) {
    return false;
  }
  const { followers, following, public_repos }: AccountReply = doc;
  return (
    isCount(followers) &&
    isCount(following) &&
    (public_repos === undefined || isCount(public_repos))
  );
}

const isTextOrNull = (val: unknown) =>
  val === null || typeof val === "string";

function hasRepoDetails({
  description,
  language,
  homepage,
  created_at,
  pushed_at,
}: RepoDetails) {
  return (
    isTextOrNull(description) &&
    isTextOrNull(language) &&
    isTextOrNull(homepage) &&
    isDate(created_at) &&
    (pushed_at === null || isDate(pushed_at))
  );
}

function isRepo(doc: unknown): doc is GithubRepo {
  if (typeof doc !== "object" || doc === null) {
    return false;
  }
  const raw: RepoReply = doc;
  const { name, html_url, stargazers_count, fork, archived } = raw;
  return (
    typeof name === "string" &&
    name.trim() !== "" &&
    typeof html_url === "string" &&
    isCount(stargazers_count) &&
    typeof fork === "boolean" &&
    typeof archived === "boolean" &&
    hasRepoDetails(raw)
  );
}

function areRepos(doc: unknown): doc is Array<GithubRepo> {
  return Array.isArray(doc) && doc.every(isRepo);
}

/**
 * Share one page of up to 100 recently pushed public repositories.
 *
 * @param user - GitHub user name.
 * @param retry - If true, replace a failed request.
 * @returns Repositories with safe links and a flag for a full response
 * page, or a failure message.
 */
export function readGithubRepos(user: string, retry = false) {
  const login = encodeURIComponent(user.toLowerCase());
  const path = `${login}/repos?per_page=${GITHUB_PAGE_SIZE}&sort=pushed`;
  return requestGithub(path, areRepos, retry).map((page) => {
    const byUrl = new Map<string, GithubRepo>();
    for (const repo of page.slice(0, GITHUB_PAGE_SIZE)) {
      if (isGithubUrl(repo.html_url)) {
        byUrl.set(repo.html_url.toLowerCase(), repo);
      }
    }
    return {
      repos: [...byUrl.values()],
      limited: page.length >= GITHUB_PAGE_SIZE,
    };
  });
}

/**
 * Read public account totals and repositories through shared requests.
 *
 * @param user - GitHub user name.
 * @returns Account totals and a repository page, or a failure message.
 */
export function readGithubProjects(user: string) {
  return ResultAsync.combine([
    requestGithub(encodeURIComponent(user.toLowerCase()), isAccount),
    readGithubRepos(user),
  ]);
}

/**
 * Read public counts for one GitHub account.
 *
 * @param user - GitHub user name.
 * @returns Counts with stars by repository, or a failure message.
 */
export function readGithubCounts(user: string) {
  return readGithubProjects(user).map(
    ([{ followers, following }, { repos }]): GithubCounts => ({
      followers,
      following,
      stars: new Map(
        repos.map((repo) => [
          repo.html_url.toLowerCase(),
          repo.stargazers_count,
        ]),
      ),
    }),
  );
}
