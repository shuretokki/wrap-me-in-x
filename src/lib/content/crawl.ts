import { postName } from "./post-name.ts";
import type { Profile, Site } from "./schema.ts";
import { siteName } from "./site-name.ts";

export const ABOUT_FILE = "about.txt";

const PAGES = ["/", "/privacy", `/${ABOUT_FILE}`];
/** Public summaries by kind of site. Our own front has none. */
const SUMMARIES = {
  folder: `/${ABOUT_FILE}$`,
  hosted: `/*/${ABOUT_FILE}$`,
  front: undefined,
};
const TRAINING_AGENTS = [
  "__usage_ai-training",
  "GPTBot",
  "ClaudeBot",
  "Applebot-Extended",
  "Google-Extended",
];

export function profileJsonLd(
  profile: Profile,
  origin: string | undefined,
) {
  const { name, bio, avatar, links } = profile;
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name,
      description: bio,
      image: `${origin ?? ""}${avatar.src}`,
      sameAs: links?.map(({ url }) => url) ?? [],
    },
  })
    .replaceAll("<", String.raw`\u003c`)
    .replaceAll("&", String.raw`\u0026`);
}

/**
 * Give search engines a name for our whole service.
 *
 * @param name - Name that results show above an address.
 * @param origin - Live address without a path.
 * @returns JSON that is safe inside a script element.
 */
export function serviceJsonLd(name: string, origin: string) {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name,
    url: `${origin}/`,
  }).replaceAll("<", String.raw`\u003c`);
}

const oneLine = (text: string) => text.replaceAll(/\s+/g, " ");

/**
 * Give training crawlers a short public summary.
 *
 * @param profile - Published name and bio.
 * @param page - Full page address, when known.
 * @returns Plain text with a final newline.
 */
export function aboutText(
  profile: Pick<Profile, "name" | "bio">,
  page: string | undefined,
) {
  const rows = [oneLine(profile.name), "", oneLine(profile.bio)];
  if (page !== undefined) {
    rows.push("", page);
  }
  return `${rows.join("\n")}\n`;
}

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
 * @param paths - Encoded paths that start with a slash.
 * @returns Sitemap XML with no entries when origin is absent.
 */
export function sitemap(
  origin: string | undefined,
  paths: Array<string> = PAGES,
) {
  const pages =
    origin === undefined ? [] : paths.map((path) => origin + path);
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
 * @param kind - Folder site, host for published pages, or our front.
 * @returns Rules as robots.txt holds them.
 */
export function crawlRules(
  origin: string | undefined,
  kind: keyof typeof SUMMARIES = "folder",
) {
  const rows = ["User-agent: *", "Disallow: /admin/"];
  if (kind === "folder") {
    rows.push("Content-Signal: search=yes, ai-train=no");
  }
  rows.push(
    "",
    ...TRAINING_AGENTS.map((agent) => `User-agent: ${agent}`),
    "Disallow: /",
  );
  const summary = SUMMARIES[kind];
  if (summary !== undefined) {
    rows.push(`Allow: ${summary}`);
  }
  if (origin !== undefined) {
    rows.push("", `Sitemap: ${origin}/sitemap.xml`);
  }
  return `${rows.join("\n")}\n`;
}
