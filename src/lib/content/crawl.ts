import { postName } from "./post-name";
import type { Site } from "./schema";
import { siteName } from "./site-name";

const PAGES = ["/", "/privacy"];

const oneLine = (text: string) => text.replaceAll(/\s+/g, " ");

/**
 * Describe a site for agents, as https://llmstxt.org/ proposes.
 *
 * @param site - Site that a build shows.
 * @returns Markdown with a name, a bio and each piece of work.
 */
export function agentNotes(site: Site) {
  const { profile, work } = site;
  const rows = work.map((entry) => {
    const { text = "", links } = entry;
    const [first] = links;
    const title = postName(entry);
    const name =
      first === undefined ? title : `[${title}](${first.url})`;
    return text === "" ? `- ${name}` : `- ${name}: ${oneLine(text)}`;
  });
  const places = (profile.links ?? []).map(
    ({ url, label }) => `- [${label ?? siteName(url)}](${url})`,
  );
  return [
    `# ${profile.name}`,
    "",
    `> ${oneLine(profile.bio)}`,
    "",
    ...places,
    "",
    "## Work",
    "",
    ...rows,
    "",
  ].join("\n");
}

/**
 * List every page for search engines.
 *
 * @param origin - Live address without a path. Without one, this list
 * stays empty, because a sitemap needs full addresses.
 * @param threadPaths - Encoded paths that start with a slash.
 * @returns Sitemap XML with no entries when origin is absent.
 */
export function sitemap(
  origin: string | undefined,
  threadPaths: Array<string> = [],
) {
  const pages =
    origin === undefined
      ? []
      : [...PAGES, ...threadPaths].map((path) => origin + path);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...pages.map((url) => `  <url><loc>${url}</loc></url>`),
    "</urlset>",
    "",
  ].join("\n");
}

/**
 * Tell crawlers where to look.
 *
 * @param origin - Live address without a path, when it is known.
 * @returns Rules as robots.txt holds them.
 */
export function crawlRules(origin: string | undefined) {
  const rows = ["User-agent: *", "Allow: /", "Disallow: /admin/"];
  if (origin !== undefined) {
    rows.push("", `Sitemap: ${origin}/sitemap.xml`);
  }
  return `${rows.join("\n")}\n`;
}
