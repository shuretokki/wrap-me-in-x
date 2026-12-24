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
