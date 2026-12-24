const known = new Map([
  ["behance.net", "Behance"],
  ["bsky.app", "Bluesky"],
  ["cal.com", "Cal.com"],
  ["discord.gg", "Discord"],
  ["calendly.com", "Calendly"],
  ["dribbble.com", "Dribbble"],
  ["facebook.com", "Facebook"],
  ["github.com", "GitHub"],
  ["gitlab.com", "GitLab"],
  ["instagram.com", "Instagram"],
  ["linkedin.com", "LinkedIn"],
  ["medium.com", "Medium"],
  ["pinterest.com", "Pinterest"],
  ["soundcloud.com", "SoundCloud"],
  ["t.me", "Telegram"],
  ["tiktok.com", "TikTok"],
  ["wa.me", "WhatsApp"],
  ["x.com", "X"],
  ["youtube.com", "YouTube"],
]);

const hostOf = (url: string) => new URL(url).host.replace(/^www\./, "");

/**
 * Tell whether we know a site well enough to name it.
 *
 * @param url - Address, even an incomplete one.
 * @returns True for sites such as Instagram.
 */
export const isKnownSite = (url: string) =>
  URL.canParse(url) && known.has(hostOf(url));

/**
 * Name a site by its address.
 *
 * @param url - Full address.
 * @returns A known name such as "Instagram", or a bare host.
 */
export function siteName(url: string) {
  const host = hostOf(url);
  return known.get(host) ?? host;
}
