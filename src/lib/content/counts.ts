import type { GithubProject } from "#boundary/github.ts";
import type { Site, Work } from "./schema";

const REPOSITORY =
  /^https:\/\/(?:www\.)?(github\.com\/[^/?#]+\/[^/?#]+)/i;

/**
 * Find GitHub repositories among links.
 *
 * @param links - Links of one piece of work.
 * @returns Lowercase repository addresses in link order, without
 * `.git` suffixes.
 */
export function repositories(links: Work["links"]) {
  return links.flatMap(({ url }) => {
    const path = REPOSITORY.exec(url)?.[1];
    return path === undefined
      ? []
      : [`https://${path}`.toLowerCase().replace(/\.git$/, "")];
  });
}

/**
 * Add newer post stars from GitHub.
 *
 * @param site - Site with its posts.
 * @param repos - Public projects from this site's GitHub account.
 * @returns Copy of a site with updated counts for posts that link to
 * listed repositories. Other posts stay unchanged.
 */
export function withStars(
  site: Site,
  repos: Array<GithubProject>,
): Site {
  const stars = new Map(
    repos.map((repo) => [
      repo.html_url.toLowerCase(),
      repo.stargazers_count,
    ]),
  );
  return {
    ...site,
    work: site.work.map((entry) => {
      const count = repositories(entry.links)
        .map((repo) => stars.get(repo))
        .find((val) => val !== undefined);
      return count === undefined ? entry : { ...entry, stars: count };
    }),
  };
}
