import {
  lookSchema,
  profileSchema,
  WORK_RESULT_LIMIT_CHARS,
  WORK_ROLE_LIMIT_CHARS,
  workSchema,
} from "../lib/content/schema";
import type { Look, Work } from "../lib/content/schema";
import { PLAYER_PROBLEM } from "../lib/content/player";
import type { SiteDocuments } from "../lib/content/site";
import { luminance } from "../lib/look/contrast";
import { lookStyles } from "../lib/look/css";
import { isBlank } from "./blank";
import theme from "../styles/theme.css?raw";

// drafts hold pictures as data, which published files never do.
const profileText = profileSchema.omit({ banner: true, avatar: true });
const workText = workSchema.omit({ pictures: true });

const MIDDLE_LUMINANCE = 0.18;
const ADDRESS =
  "This address is not complete. Copy it from your browser, such as https://example.com.";
const hints = new Map([
  ["name", "Your page needs a name. Type yours or a studio name."],
  ["handle", "Your page needs a handle, such as robin."],
  ["bio", "Say in one line what you do."],
  ["url", ADDRESS],
  [
    "contact",
    "One contact is not complete. Finish it, or remove it with its bin.",
  ],
  ["githubTab.projects", "Pick up to six project names."],
  ["githubTab.shown", "Choose whether to show a GitHub tab."],
  ["topBar", "Choose Name or Tabs only."],
  ["title", "Give this a title, so people know what it is."],
  ["player", PLAYER_PROBLEM],
  [
    "date",
    "Use a year such as 2026, a month such as 2026-05, or a day such as 2026-05-21.",
  ],
  ["label", "Type a name, or remove this row with its bin."],
  ["cv", ADDRESS],
  [
    "role",
    "Say what you did, such as Designer, or remove this row with its bin.",
  ],
  ["value", "Fill this in, or remove this row with its bin."],
]);
const workHints = new Map([
  ["pinned", "Choose whether to pin this post."],
  ["role", `Use up to ${WORK_ROLE_LIMIT_CHARS} characters here.`],
  ["result", `Use up to ${WORK_RESULT_LIMIT_CHARS} characters here.`],
]);
const UNKNOWN = "Something here does not fit. Undo your last change.";

interface Issue {
  path: Array<PropertyKey>;
}

function collect(
  problems: Map<string, string>,
  prefix: string,
  issues: Array<Issue>,
) {
  for (const { path } of issues) {
    const field = path
      .map(String)
      .join(".")
      .replace(/^githubTab\.projects\..+/, "githubTab.projects");
    const name = field.split(".").at(-1) ?? field;
    const hint = prefix.startsWith("work.")
      ? workHints.get(field)
      : undefined;
    problems.set(
      `${prefix}${field}`,
      hint ?? hints.get(field) ?? hints.get(name) ?? UNKNOWN,
    );
  }
}

function checkWork(
  problems: Map<string, string>,
  { id: _, pictures, ...rest }: Work,
  idx: number,
) {
  const doc = workText.safeParse(rest);
  collect(problems, `work.${idx}.`, doc.error?.issues ?? []);
  const { text = "", links, player } = rest;
  if (
    text === "" &&
    player === undefined &&
    links.length === 0 &&
    pictures.every(isBlank)
  ) {
    problems.set(
      `work.${idx}.text`,
      "Add text, a picture, a link, or a video or sound address.",
    );
  }
}

function colourHint(look: Look, field: string) {
  const theme = field.startsWith("dark") ? "dark" : "light";
  const page =
    look[theme]?.page ?? (theme === "dark" ? "#000000" : "#ffffff");
  const way = luminance(page) > MIDDLE_LUMINANCE ? "darker" : "lighter";
  return `This colour is hard to read on your ${theme} page. Pick a ${way} one.`;
}

function checkProfile(
  problems: Map<string, string>,
  profile: SiteDocuments["profile"],
) {
  const { banner: _, avatar: __, footer, cv, ...about } = profile;
  const { image: ____, ...words } = footer ?? {};
  const res = profileText.safeParse({
    ...about,
    footer: words,
    // a chosen file stays as data until somebody publishes.
    cv: cv?.startsWith("data:") === true ? undefined : cv,
  });
  collect(problems, "profile.", res.error?.issues ?? []);
}

/**
 * Check a draft and write its colours and fonts as CSS.
 *
 * @param docs - Draft documents.
 * @returns CSS without font imports, and a message for each field
 * that visitors could not use.
 */
export function checkDraft(docs: SiteDocuments) {
  const problems = new Map<string, string>();
  checkProfile(problems, docs.profile);
  for (const [idx, entry] of docs.work.entries()) {
    checkWork(problems, entry, idx);
  }
  const { background, ...plain } = docs.look;
  const { image: ___, ...effect } = background ?? {};
  const fits = lookSchema.safeParse({ ...plain, background: effect });
  collect(problems, "look.", fits.error?.issues ?? []);
  const css = fits.success
    ? lookStyles(fits.data, theme, (field) => {
        problems.set(`look.${field}`, colourHint(docs.look, field));
      })
    : "";
  return { css: css.replaceAll(/@import [^;]+;\n?/g, ""), problems };
}
