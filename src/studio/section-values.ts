import { readPlayer } from "#lib/content/player.ts";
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
  n === undefined || n === 0
    ? "Nothing yet"
    : `${n} ${name}${n === 1 ? "" : "s"}`;

const labelOr = (label: string | undefined, fallback: string) =>
  label === undefined || label === "" ? fallback : label;

function profileSummaries(profile: Profile): Summaries {
  const { action = {}, footer = {}, links = [] } = profile;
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
    facts: labelOr(facts, "Place, since, post count, CV"),
    action:
      links.length > 0
        ? `${count(links.length, "link")} · ${button}`
        : button,
    experience: count(profile.experience?.length, "role"),
    footer: footer.hidden === true ? "Hidden" : "Shown",
  };
}

function backgroundSample({
  image,
  shader,
  effect,
  overlay,
}: NonNullable<Look["background"]>) {
  if (image !== undefined && overlay !== true) {
    return { image: image.src, shader: "none" };
  }
  return {
    shader:
      image === undefined && effect === "none"
        ? "none"
        : (shader ?? DEFAULT_SHADER),
  };
}

/**
 * Resolve sample options for Look rows.
 *
 * @param look - Draft appearance settings.
 * @returns Sample options with defaults for settings left blank.
 */
export function lookSamples(look: Look) {
  return {
    fonts: look.headingFont ?? "pixelify",
    shape: shapeOf(look),
    icons: look.icons ?? DEFAULT_ICONS,
    background: backgroundSample(look.background ?? {}),
    effect:
      look.pictures?.effect === "none"
        ? "none"
        : (look.pictures?.pattern ?? "squares"),
    layout: look.topBar ?? "name",
  };
}

function lookSummaries(look: Look): Summaries {
  const samples = lookSamples(look);
  const label = look.light?.accent ?? "Default accent";
  const tone = optionLabel(buttonColours, look.buttons?.color, "text");
  const bar = samples.layout === "tabs" ? "Tabs only" : "Name";
  const move = look.motion === "off" ? "Motion off" : "Motion on";
  return {
    colours: `${label} · ${tone} buttons`,
    fonts: optionLabel(fontNames, samples.fonts),
    shape: optionLabel(shapeNames, samples.shape),
    icons: optionLabel(iconNames, samples.icons),
    background:
      samples.background.image === undefined
        ? optionLabel(backgroundNames, samples.background.shader)
        : "Image",
    effect: optionLabel(patternNames, samples.effect),
    layout: `${bar} · ${move}`,
  };
}

function mediaSummary(work: Work) {
  const n = work.pictures.filter((el) => !isBlank(el)).length;
  const parts: Array<string | undefined> = [
    readPlayer(work.player)?.service,
  ];
  if (n > 0) {
    parts.push(count(n, "picture"));
  }
  if (work.compare === true && n === 2) {
    parts.push("Before and after");
  }
  return joined(parts);
}

function detailsSummary({ role, result, credits }: Work) {
  const parts = [role, result];
  if (credits.length > 0) {
    parts.push(count(credits.length, "credit"));
  }
  return joined(parts);
}

const joined = (parts: Array<string | undefined>) =>
  labelOr(parts.filter(Boolean).join(" · "), "Nothing yet");

function workSummaries(work: Work | undefined): Summaries {
  if (work === undefined) {
    return {};
  }
  return {
    media: mediaSummary(work),
    thread: count(work.steps?.length, "step"),
    links: count(work.links.length, "link"),
    details: detailsSummary(work),
  };
}

/**
 * Summarize draft settings for each row in one tab.
 *
 * @param tab - Tab whose rows need summaries.
 * @param docs - Draft documents, including values being edited.
 * @param post - Active post for Work summaries.
 * @returns Text keyed by section ID. Work shows defaults without a post.
 */
export function sectionSummaries(
  tab: Tab,
  docs: SiteDocuments,
  post?: Work,
): Summaries {
  switch (tab) {
    case "Profile":
      return profileSummaries(docs.profile);
    case "Work":
      return workSummaries(post);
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
