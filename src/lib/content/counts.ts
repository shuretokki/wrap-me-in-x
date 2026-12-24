import type { GithubCounts } from "../../boundary/github";
import type { Site } from "./schema";

function repoUrl(link: string) {
  const { origin, pathname } = new URL(link.toLowerCase());
  return origin + pathname.replace(/\/$/, "");
}

/**
 * Replace stored counts with newer ones from GitHub.
 *
 * @param site - Site with counts from its content files.
 * @param counts - Counts for this site's GitHub account.
 * @returns Copy of a site. Projects that GitHub did not list keep
 * their stored stars.
 */
export function withCounts(site: Site, counts: GithubCounts): Site {
  const { followers, following, stars } = counts;
  return {
    ...site,
    profile: { ...site.profile, followers, following },
    projects: site.projects.map((project) => ({
      ...project,
      stars: stars.get(repoUrl(project.url)) ?? project.stars,
    })),
  };
}

/**
 * List numbers that a profile chooses to show.
 *
 * @param site - Site with its profile and projects.
 * @returns Labels with values in their chosen order. A number that
 * nobody has given is left out.
 */
export function profileNumbers(site: Site) {
  const { projects } = site;
  const { following, followers, numbers } = site.profile;
  let stars = 0;
  for (const project of projects) {
    stars += project.stars;
  }
  const all = {
    following,
    followers,
    stars,
    projects: projects.length,
  };
  return (numbers ?? ["following", "followers"]).flatMap((name) => {
    const val = all[name];
    const label = name.charAt(0).toUpperCase() + name.slice(1);
    return val === undefined ? [] : [{ label, val }];
  });
}
