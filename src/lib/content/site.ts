import type { Look, Profile, Site, Work } from "./schema.ts";

/** Documents that describe one person's site. */
export interface SiteDocuments {
  look: Look;
  profile: Profile;
  /** Work in display order. */
  work: Array<Work>;
}

const BACKGROUND_PIXEL_PX = 4;
const PICTURE_PIXEL_PX = 2;

function backgroundOf({ background }: Look): Site["background"] {
  return {
    effect: background?.effect ?? "shader",
    speed: background?.speed ?? 1,
    pixelSize: background?.pixelSize ?? BACKGROUND_PIXEL_PX,
    image: background?.image,
  };
}

function describe(profile: Profile): Profile {
  const { name, banner, avatar } = profile;
  return {
    ...profile,
    banner: { alt: "", ...banner },
    avatar: { alt: `Profile picture of ${name}`, ...avatar },
  };
}

/**
 * Combine a site's documents and fill in default settings.
 *
 * @param docs - Checked look, profile and work.
 * @returns Everything a template needs.
 */
export function toSite(docs: SiteDocuments): Site {
  const { look, profile, work } = docs;
  return {
    background: backgroundOf(look),
    pictures: {
      effect: look.pictures?.effect ?? "shader",
      pixelSize: look.pictures?.pixelSize ?? PICTURE_PIXEL_PX,
    },
    topBar: look.topBar ?? "name",
    startsPaused: look.motion === "off",
    profile: describe(profile),
    work: work.map((entry) => ({
      ...entry,
      pictures: entry.pictures.map((picture) => ({
        alt: `Picture of ${entry.title}`,
        ...picture,
      })),
    })),
  };
}
