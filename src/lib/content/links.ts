import type { Work } from "./schema";

type WorkLink = Work["links"][number];

const labels: Array<[RegExp, string]> = [
  [/(?:^|\.)github\.com$|(?:^|\.)gitlab\.com$/, "Code"],
  [/(?:^|\.)(?:youtube\.com|youtu\.be|vimeo\.com)$/, "Watch"],
  [/(?:^|\.)(?:soundcloud\.com|spotify\.com|bandcamp\.com)$/, "Listen"],
  [/(?:^|\.)(?:doi\.org|arxiv\.org|medium\.com)$/, "Read"],
  [/(?:^|\.)figma\.com$/, "Design"],
];

/**
 * Name a link by what a visitor does there.
 *
 * @param link - Link with an optional label of its own.
 * @returns Chosen label, a word for a known site, or "View".
 */
export function linkLabel(link: WorkLink) {
  const { host } = new URL(link.url);
  return (
    link.label ??
    labels.find(([site]) => site.test(host))?.[1] ??
    "View"
  );
}

/**
 * Tell whether a link leads to GitHub.
 *
 * @param link - Link to look at.
 * @returns True for GitHub and its subdomains.
 */
export function isGithub(link: WorkLink) {
  return /(?:^|\.)github\.com$/.test(new URL(link.url).host);
}
