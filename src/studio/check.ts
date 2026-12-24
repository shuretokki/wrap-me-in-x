import {
  lookSchema,
  profileSchema,
  workSchema,
} from "../lib/content/schema";
import type { Work } from "../lib/content/schema";
import type { SiteDocuments } from "../lib/content/site";
import { lookStyles } from "../lib/look/css";
import { isBlank } from "./blank";
import theme from "../styles/theme.css?raw";

// drafts hold pictures as data, which published files never do.
const profileText = profileSchema.omit({ banner: true, avatar: true });
const workText = workSchema.omit({ pictures: true });

const ADDRESS = "Use a full address that starts with https://";
const hints = new Map([
  ["name", "Add a name."],
  ["handle", "Add a handle."],
  ["bio", "Add a line about yourself."],
  ["location", "Add a place."],
  ["since", "Add a short line."],
  ["url", ADDRESS],
  [
    "contact",
    "Use an email, a number that starts with +, or a full link.",
  ],
  ["github", "Use only your GitHub user name."],
  ["title", "Add a title."],
  ["date", "Use a year, such as 2026, or 2026-05, or 2026-05-21."],
  ["label", "Add a name."],
  ["value", "Fill this in, or remove it."],
]);

interface Issue {
  path: Array<PropertyKey>;
}

function collect(
  problems: Map<string, string>,
  prefix: string,
  issues: Array<Issue>,
) {
  for (const { path } of issues) {
    const field = path.map(String).join(".");
    const name = field.split(".").at(-1) ?? field;
    problems.set(`${prefix}${field}`, hints.get(name) ?? "Check this.");
  }
}

function checkWork(
  problems: Map<string, string>,
  { id: _, pictures, ...rest }: Work,
  idx: number,
) {
  const doc = workText.safeParse(rest);
  collect(problems, `work.${idx}.`, doc.error?.issues ?? []);
  const { text = "", links } = rest;
  if (pictures.every(isBlank) && links.length === 0 && text === "") {
    problems.set(
      `work.${idx}.text`,
      "Add some text, a picture or a link.",
    );
  }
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
  const { banner: _, avatar: __, footer, ...about } = docs.profile;
  const { image: ____, ...words } = footer ?? {};
  const res = profileText.safeParse({ ...about, footer: words });
  collect(problems, "profile.", res.error?.issues ?? []);
  for (const [idx, entry] of docs.work.entries()) {
    checkWork(problems, entry, idx);
  }
  const { background, ...plain } = docs.look;
  const { image: ___, ...effect } = background ?? {};
  const fits = lookSchema.safeParse({ ...plain, background: effect });
  collect(problems, "look.", fits.error?.issues ?? []);
  const css = fits.success
    ? lookStyles(docs.look, theme, (field, msg) => {
        problems.set(`look.${field}`, `Hard to read: ${msg}`);
      })
    : "";
  return { css: css.replaceAll(/@import [^;]+;\n?/g, ""), problems };
}
