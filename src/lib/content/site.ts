import type { SharePictures } from "#lib/content/share-picture.ts";
import { DEFAULT_ICONS } from "#lib/icons/names.ts";
import { postName } from "./post-name.ts";
import type {
  Look,
  PictureChoice,
  PictureEffect,
  Profile,
  Site,
  Work,
} from "./schema.ts";

/** Documents that describe one person's site. */
export interface SiteDocuments {
  look: Look;
  profile: Profile;
  /** Keep posts in owner order. */
  work: Array<Work>;
  shares?: SharePictures | undefined;
}

type FooterFile = NonNullable<Profile["footer"]>;

/** Background of a site that sets none. */
export const DEFAULT_SHADER = "noise";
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
    shader: background?.shader ?? DEFAULT_SHADER,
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
  { footer = {} }: Profile,
  look: Look,
): Site["footer"] {
  if (footer.hidden === true) {
    return undefined;
  }
  return {
    title: footer.title ?? FOOTER_WORDS.title,
    text: footer.text ?? FOOTER_WORDS.text,
    layout: footer.layout ?? "standard",
    effect: ownChoice(look, look.footer),
    image: footerPicture(footer),
  };
}

// a page carries its data as text, where hidden words would show.
function describe(profile: Profile): Profile {
  const { banner, avatar, footer, action, contact, ...rest } = profile;
  return {
    ...rest,
    // contacts show in a footer and nowhere else.
    contact: footer?.hidden === true ? undefined : contact,
    action: action?.hidden === true ? { hidden: true } : action,
    banner: { alt: "", ...banner },
    avatar: { alt: `Profile picture of ${rest.name}`, ...avatar },
  };
}

/**
 * Select posts for public pages and Studio previews.
 *
 * @param work - Draft posts in display order.
 * @returns Visible posts in their original order.
 */
export function visibleWork(work: SiteDocuments["work"]) {
  return work.filter((post) => post.hidden !== true);
}

/**
 * Combine a site's documents and fill in default settings.
 *
 * @param docs - Checked look, profile and work.
 * @returns Everything a template needs.
 */
export function toSite(docs: SiteDocuments): Site {
  const { look, profile, work } = docs;
  const privacy = profile.links?.find(
    ({ label, url }) =>
      label === "Privacy" && URL.parse(url)?.pathname === "/privacy",
  );
  return {
    background: backgroundOf(look),
    pictures: choiceOf(look.pictures),
    banner: ownChoice(look, look.banner),
    avatar: ownChoice(look, look.avatar),
    footer: footerOf(profile, look),
    topBar: look.topBar ?? "name",
    icons: look.icons ?? DEFAULT_ICONS,
    startsPaused: look.motion === "off",
    privacy: privacy?.url,
    profile: describe({
      ...profile,
      links: profile.links?.filter((link) => link !== privacy),
    }),
    work: visibleWork(work).map((entry) => {
      const alt = `Picture of ${postName(entry)}`;
      return {
        ...entry,
        pictures: entry.pictures.map((picture) => ({
          ...picture,
          alt: picture.alt ?? alt,
        })),
        steps: entry.steps?.map((step) => ({
          ...step,
          pictures: step.pictures.map((pic) => ({
            ...pic,
            alt: pic.alt ?? `Picture of ${postName(step)}`,
          })),
        })),
      };
    }),
  };
}
