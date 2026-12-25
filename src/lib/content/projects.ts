import type { GithubProject } from "../../boundary/github";

export const MAX_GITHUB_PROJECTS = 6;

function byStars(a: GithubProject, b: GithubProject) {
  const stars = b.stargazers_count - a.stargazers_count;
  const push =
    (b.pushed_at === null ? 0 : Date.parse(b.pushed_at)) -
    (a.pushed_at === null ? 0 : Date.parse(a.pushed_at));
  return stars === 0 ? push : stars;
}

/**
 * Choose repositories to feature on a GitHub tab.
 *
 * @param repos - Public repositories from GitHub.
 * @param names - Repository names in display order. If empty, rank by
 * stars and push date.
 * @returns Up to six projects, excluding forks and archives.
 */
export function chooseProjects(
  repos: Array<GithubProject>,
  names: Array<string> = [],
) {
  const live = repos.filter((repo) => !repo.fork && !repo.archived);
  if (names.length === 0) {
    return live.sort(byStars).slice(0, MAX_GITHUB_PROJECTS);
  }
  const byName = new Map(
    live.map((repo) => [repo.name.toLowerCase(), repo]),
  );
  const ordered = new Set(names.map((name) => name.toLowerCase()));
  return [...ordered]
    .flatMap((name) => byName.get(name) ?? [])
    .slice(0, MAX_GITHUB_PROJECTS);
}
