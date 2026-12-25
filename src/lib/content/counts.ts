import type { GithubCounts } from "../../boundary/github";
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
 * Add newer numbers from GitHub.
 *
 * @param site - Site with numbers from its content files.
 * @param counts - Numbers for this site's GitHub account.
 * @returns Copy of a site. Work gets stars only when it links a
 * repository that GitHub listed.
 */
export function withCounts(site: Site, counts: GithubCounts): Site {
  const { followers, following, stars } = counts;
  return {
    ...site,
    profile: { ...site.profile, followers, following },
    work: site.work.map((entry) => {
      const count = repositories(entry.links)
        .map((repo) => stars.get(repo))
        .find((val) => val !== undefined);
      return count === undefined ? entry : { ...entry, stars: count };
    }),
  };
}

/**
 * List numbers that a profile chooses to show.
 *
 * @param site - Site with its profile and work.
 * @returns Labels with values in their chosen order. A number that
 * nobody has given is left out.
 */
export function profileNumbers(site: Site) {
  const { following, followers, numbers } = site.profile;
  let stars: number | undefined;
  for (const entry of site.work) {
    if (entry.stars !== undefined) {
      stars = (stars ?? 0) + entry.stars;
    }
  }
  const all = { following, followers, stars, posts: site.work.length };
  return (numbers ?? ["following", "followers"]).flatMap((name) => {
    const val = all[name];
    const label = name.charAt(0).toUpperCase() + name.slice(1);
    return val === undefined ? [] : [{ label, val }];
  });
}
