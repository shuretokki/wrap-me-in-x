import type {
  Look,
  PictureChoice,
  PictureEffect,
  Profile,
  Site,
  Work,
} from "./schema.ts";
import { siteName } from "./site-name.ts";

/** Documents that describe one person's site. */
export interface SiteDocuments {
  look: Look;
  profile: Profile;
  /** Work in display order. */
  work: Array<Work>;
}

type FooterFile = NonNullable<Profile["footer"]>;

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

function choiceOf(own: Look["pictures"]): PictureChoice {
  return {
    ...pictureEffect(own),
    shows: own?.shows ?? "shader",
    tap: own?.tap !== false,
  };
}

function ownChoice(look: Look, own: Look["banner"]): PictureChoice {
  const all = choiceOf(look.pictures);
  if (own === undefined) {
    return all;
  }
  return own === "original"
    ? { ...all, effect: "none" }
    : { ...all, effect: "shader", shows: "shader", pattern: own };
}

function footerPicture({ art = "default", image }: FooterFile) {
  return art === "image" ? (image ?? "none") : art;
}

function footerOf(
  { footer = {}, name, links = [] }: Profile,
  look: Look,
): Site["footer"] {
  if (footer.hidden === true) {
    return undefined;
  }
  return {
    title: footer.title ?? FOOTER_WORDS.title,
    text: footer.text ?? FOOTER_WORDS.text,
    layout: footer.layout ?? "standard",
    word: footer.word ?? name,
    style: footer.style ?? "plain",
    links: links.map(({ url, label }) => ({
      url,
      text: label ?? siteName(url),
    })),
    effect: ownChoice(look, look.footer),
    image: footerPicture(footer),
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
    pictures: choiceOf(look.pictures),
    banner: ownChoice(look, look.banner),
    avatar: ownChoice(look, look.avatar),
    footer: footerOf(profile, look),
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
