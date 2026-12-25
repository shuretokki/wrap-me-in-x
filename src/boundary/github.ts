import { ResultAsync } from "neverthrow";
import {
  GITHUB_PAGE_SIZE,
  isCount,
  isDate,
  isGithubUrl,
  requestGithub,
} from "./github-request";

export interface GithubProject {
  name: string;
  html_url: string;
  stargazers_count: number;
  description: string | null;
  language: string | null;
  pushed_at: string | null;
  fork: boolean;
  archived: boolean;
}

export interface GithubRepo extends GithubProject {
  homepage: string | null;
  created_at: string;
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

/**
 * Check a GitHub project totals object.
 *
 * @param doc - GitHub reply or totals from a stored snapshot.
 * @returns True for an object with an absent or valid public project
 * count. A valid count is a whole number of zero or more.
 */
export function isGithubProjectTotals(
  doc: unknown,
): doc is { public_repos?: number | undefined } {
  return (
    typeof doc === "object" &&
    doc !== null &&
    !Array.isArray(doc) &&
    (!("public_repos" in doc) ||
      doc.public_repos === undefined ||
      isCount(doc.public_repos))
  );
}

const isTextOrNull = (val: unknown) =>
  val === null || typeof val === "string";

function hasProjectDetails({
  description,
  language,
  pushed_at,
}: RepoDetails) {
  return (
    isTextOrNull(description) &&
    isTextOrNull(language) &&
    (pushed_at === null || isDate(pushed_at))
  );
}

export function isGithubProject(doc: unknown): doc is GithubProject {
  if (typeof doc !== "object" || doc === null) {
    return false;
  }
  const raw: RepoReply = doc;
  const { name, html_url, stargazers_count, fork, archived } = raw;
  return (
    typeof name === "string" &&
    name.trim() !== "" &&
    isGithubUrl(html_url) &&
    isCount(stargazers_count) &&
    typeof fork === "boolean" &&
    typeof archived === "boolean" &&
    hasProjectDetails(raw)
  );
}

export function isGithubRepo(doc: unknown): doc is GithubRepo {
  return (
    isGithubProject(doc) &&
    "homepage" in doc &&
    isTextOrNull(doc.homepage) &&
    "created_at" in doc &&
    isDate(doc.created_at)
  );
}

function areRepos(doc: unknown): doc is Array<GithubRepo> {
  return Array.isArray(doc) && doc.every(isGithubRepo);
}

/**
 * Share one page of up to 100 recently pushed public repositories.
 *
 * @param user - GitHub user name.
 * @param token - Optional server credential.
 * @returns Repositories with safe links and a flag for a full response
 * page, or a failure message.
 */
export function readGithubRepos(user: string, token?: string) {
  const login = encodeURIComponent(user.toLowerCase());
  const query = `per_page=${GITHUB_PAGE_SIZE}&sort=pushed`;
  const path = `${login}/repos?${query}&type=owner`;
  return requestGithub(path, areRepos, token).map((page) => {
    const byUrl = new Map<string, GithubRepo>();
    for (const repo of page.slice(0, GITHUB_PAGE_SIZE)) {
      const open =
        "private" in repo
          ? repo.private === false
          : token === undefined;
      if (open) {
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
 * Read a public project count and repositories through shared requests.
 *
 * @param user - GitHub user name.
 * @returns Project count and a repository page, or a failure message.
 */
export function readGithubProjects(user: string) {
  return ResultAsync.combine([
    readGithubTotals(user),
    readGithubRepos(user),
  ]);
}

export function readGithubTotals(user: string, token?: string) {
  const path = encodeURIComponent(user.toLowerCase());
  return requestGithub(path, isGithubProjectTotals, token);
}
