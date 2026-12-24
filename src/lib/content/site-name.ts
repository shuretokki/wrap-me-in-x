const known = new Map([
  ["behance.net", "Behance"],
  ["bsky.app", "Bluesky"],
  ["cal.com", "Cal.com"],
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

/**
 * Name a site by its address.
 *
 * @param url - Full address.
 * @returns A known name such as "Instagram", or a bare host.
 */
export function siteName(url: string) {
  const host = new URL(url).host.replace(/^www\./, "");
  return known.get(host) ?? host;
}
