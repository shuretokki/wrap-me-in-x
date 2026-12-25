import { readPlayer } from "#lib/content/player.ts";
import { postName } from "#lib/content/post-name.ts";
import type { Look, Profile, Work } from "#lib/content/schema.ts";
import { DEFAULT_SHADER } from "#lib/content/site.ts";
import type { SiteDocuments } from "#lib/content/site.ts";
import { DEFAULT_ICONS } from "#lib/icons/names.ts";
import { shapeOf } from "#lib/look/shape.ts";
import { isBlank } from "./blank";
import type { Section, Tab } from "./groups";
import {
  backgroundNames,
  buttonColours,
  fontNames,
  iconNames,
  patternNames,
  shapeNames,
} from "./presets";

type Summaries = Partial<Record<Section["id"], string>>;

const optionLabel = (
  options: ReadonlyArray<readonly [string, string]>,
  id: string | undefined,
  fallback = "",
) => {
  const key = id ?? fallback;
  return options.find(([val]) => val === key)?.[1] ?? key;
};

const count = (n: number | undefined, name: string) =>
  `${n ?? 0} ${name}${n === 1 ? "" : "s"}`;

const labelOr = (label: string | undefined, fallback: string) =>
  label === undefined || label === "" ? fallback : label;

function profileSummaries(profile: Profile): Summaries {
  const { action = {}, footer = {} } = profile;
  const button =
    action.hidden === true
      ? "Button hidden"
      : labelOr(action.text, "Follow");
  const pictures = [
    !isBlank(profile.avatar) && "Profile picture",
    !isBlank(profile.banner) && "banner",
  ]
    .filter(Boolean)
    .join(" and ");
  const facts = [profile.location, profile.since]
    .filter(Boolean)
    .join(" · ");
  return {
    pictures: labelOr(pictures, "Nothing yet"),
    bio: labelOr(profile.name, "No name yet"),
    facts: labelOr(facts, "Place, since, numbers, CV"),
    action: `${count(profile.links?.length, "link")} · ${button}`,
    experience: count(profile.experience?.length, "role"),
    footer: footer.hidden === true ? "Hidden" : "Shown",
  };
}

function backgroundLabel(bg: NonNullable<Look["background"]>) {
  const { image, shader, effect, overlay } = bg;
  const moves =
    image === undefined ? effect !== "none" : overlay === true;
  if (moves) {
    return optionLabel(backgroundNames, shader, DEFAULT_SHADER);
  }
  return image === undefined ? "None" : "Image";
}

function lookSummaries(look: Look): Summaries {
  const { light = {}, buttons = {}, pictures = {} } = look;
  return {
    colours: light.accent ?? "Default accent",
    buttons: optionLabel(buttonColours, buttons.color, "text"),
    fonts: optionLabel(fontNames, look.headingFont, "pixelify"),
    shape: optionLabel(shapeNames, shapeOf(look)),
    icons: optionLabel(iconNames, look.icons, DEFAULT_ICONS),
    background: backgroundLabel(look.background ?? {}),
    effect: optionLabel(
      patternNames,
      pictures.effect === "none" ? "none" : pictures.pattern,
      "squares",
    ),
    layout: look.topBar === "tabs" ? "Tabs only" : "Name",
    motion: look.motion === "off" ? "Off" : "On",
  };
}

function workSummaries(work: Work | undefined): Summaries {
  const { pictures, steps, links, credits, player } = work ?? {};
  return {
    text: work === undefined ? "No posts yet" : postName(work),
    pictures: count(pictures?.length, "picture"),
    player: readPlayer(player)?.service ?? "No player",
    thread: count(steps?.length, "step"),
    links: count(links?.length, "link"),
    credits: count(credits?.length, "credit"),
  };
}

/**
 * Summarize draft settings for each row in one tab.
 *
 * @param tab - Tab whose rows need summaries.
 * @param docs - Draft documents, including values being edited.
 * @param postIndex - Zero-based index of a post in Work.
 * @returns Text keyed by section ID. Work shows defaults without a post.
 */
export function sectionSummaries(
  tab: Tab,
  docs: SiteDocuments,
  postIndex: number,
): Summaries {
  switch (tab) {
    case "Profile":
      return profileSummaries(docs.profile);
    case "Work":
      return workSummaries(docs.work[postIndex]);
    case "Look":
      return lookSummaries(docs.look);
    case "Site": {
      const login = docs.profile.github;
      return {
        github:
          login === undefined
            ? "GitHub disconnected"
            : `Connected as ${login}`,
      };
    }
  }
}
