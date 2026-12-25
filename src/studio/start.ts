import type { SiteDocuments } from "#lib/content/site.ts";
import { blank } from "./blank";

/**
 * Start a draft without work or chosen pictures.
 *
 * @param name - Name shown on a new page.
 * @returns Documents for a new site.
 */
export function emptySite(name: string): SiteDocuments {
  return {
    look: {},
    profile: {
      name,
      handle: "you",
      bio: "Say in one line what you do.",
      banner: blank,
      avatar: blank,
    },
    work: [],
  };
}
