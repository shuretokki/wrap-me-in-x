import type {
  Look,
  PictureEffect,
  Profile,
  Site,
  Work,
} from "./schema.ts";

/** Documents that describe one person's site. */
export interface SiteDocuments {
  look: Look;
  profile: Profile;
  /** Work in display order. */
  work: Array<Work>;
}

const BACKGROUND_PIXEL_PX = 4;
const PICTURE_PIXEL_PX = 2;

/**
 * Fill in how pictures are drawn.
 *
 * @param own - Settings of one site, if any.
 * @param pixelSize - Pixel side when a site sets none.
 * @returns Complete picture settings.
 */
export function pictureEffect(
  own: Look["pictures"],
  pixelSize = PICTURE_PIXEL_PX,
): PictureEffect {
  return {
    effect: own?.effect ?? "shader",
    pattern: own?.pattern ?? "squares",
    pixelSize: own?.pixelSize ?? pixelSize,
  };
}

function backgroundOf({ background }: Look): Site["background"] {
  return {
    ...pictureEffect(background, BACKGROUND_PIXEL_PX),
    shader: background?.shader ?? "smoke",
    speed: background?.speed ?? 1,
    image: background?.image,
    overlay: background?.overlay === true,
  };
}

/** Footer words of a site that sets none. */
export const FOOTER_WORDS = {
  title: "That’s everything so far.",
  text: "Want to build something together?",
};

function footerOf({ footer = {} }: Profile): Site["footer"] {
  const { hidden, title, text, art = "default", image } = footer;
  if (hidden === true) {
    return undefined;
  }
  return {
    title: title ?? FOOTER_WORDS.title,
    text: text ?? FOOTER_WORDS.text,
    layout: footer.layout ?? "standard",
    image: art === "image" ? (image ?? "none") : art,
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
      ...pictureEffect(look.pictures),
      shows: look.pictures?.shows ?? "shader",
      tap: look.pictures?.tap !== false,
    },
    footer: footerOf(profile),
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
