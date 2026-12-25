import { PLAYER_PROBLEM } from "#lib/content/player.ts";
import {
  lookSchema,
  profileSchema,
  workFields,
} from "#lib/content/schema.ts";
import type { Look, Work } from "#lib/content/schema.ts";
import type { SiteDocuments } from "#lib/content/site.ts";
import {
  EMPTY_POST,
  EMPTY_STEP,
  hasPostContent,
  hasSteps,
  MAX_STEP_PICTURES,
  MAX_STEPS,
  MAX_THREADS,
  THREAD_LIMIT,
  WORK_RESULT_LIMIT_CHARS,
  WORK_ROLE_LIMIT_CHARS,
} from "#lib/content/work-fields.ts";
import { luminance } from "#lib/look/contrast.ts";
import { lookStyles } from "#lib/look/css.ts";
import { isBlank } from "./blank";
import theme from "#styles/theme.css?raw";

// drafts hold pictures as data, which published files never do.
const profileText = profileSchema.omit({ banner: true, avatar: true });
const workText = workFields.omit({ pictures: true, steps: true });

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
  ["title", "Use text for a title."],
  ["compare", "Choose whether to compare these pictures."],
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
  { id: _, pictures, steps: __, ...rest }: Work,
  idx: number,
) {
  const doc = workText.safeParse(rest);
  if (!doc.success) {
    collect(problems, `work.${idx}.`, doc.error.issues);
    return;
  }
  if (
    !hasPostContent({
      ...doc.data,
      pictures: pictures.filter((pic) => !isBlank(pic)),
    })
  ) {
    problems.set(`work.${idx}.title`, EMPTY_POST);
  }
}

function checkSteps(
  problems: Map<string, string>,
  steps: NonNullable<Work["steps"]>,
  idx: number,
) {
  for (const [i, step] of steps.entries()) {
    const field = `work.${idx}.steps.${i}`;
    if (step.pictures.length > MAX_STEP_PICTURES) {
      problems.set(
        `${field}.pictures`,
        `Use up to ${MAX_STEP_PICTURES} pictures in a step.`,
      );
    }
    if (
      (step.text?.trim() ?? "") === "" &&
      step.pictures.length === 0
    ) {
      problems.set(`${field}.text`, EMPTY_STEP);
    }
  }
  if (steps.length > MAX_STEPS) {
    problems.set(
      `work.${idx}.steps`,
      `Use up to ${MAX_STEPS} steps in a thread.`,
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
    checkSteps(problems, entry.steps ?? [], idx);
  }
  const posts = docs.work.filter(hasSteps);
  for (const post of posts.slice(MAX_THREADS)) {
    const idx = docs.work.indexOf(post);
    problems.set(`work.${idx}.steps`, THREAD_LIMIT);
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
