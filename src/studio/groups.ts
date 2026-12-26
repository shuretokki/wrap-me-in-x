import type glyphs from "./glyphs.json";
import type { Part } from "./messages";

type Glyph = keyof typeof glyphs;

function row<Id extends string>(
  id: Id,
  name: string,
  [icon, ...parts]: [Glyph?, ...Array<Part>] = [],
) {
  return { id, name, icon, parts };
}

function tab<Id extends string, Row extends ReturnType<typeof row>>(
  id: Id,
  icon: Glyph,
  sections: Array<Row>,
) {
  return { id, icon, sections };
}

export const tabs = [
  tab("Profile", "user", [
    row("pictures", "Pictures", ["image", "avatar", "banner"]),
    row("bio", "Name and bio", ["bio", "name", "handle", "bio"]),
    row("facts", "Facts", [
      "pin",
      "location",
      "since",
      "post-count",
      "cv",
    ]),
    row("action", "Links and button", ["link", "action", "links"]),
    row("experience", "Experience", ["briefcase", "experience"]),
    row("footer", "Footer", ["footer", "footer"]),
  ]),
  tab("Work", "briefcase", [
    row("media", "Media", ["media"]),
    row("thread", "Thread", ["thread"]),
    row("links", "Links", ["link"]),
    row("details", "Details", ["info"]),
  ]),
  tab("Look", "swatch", [
    row("colours", "Colours"),
    row("fonts", "Fonts"),
    row("shape", "Shape"),
    row("icons", "Icons"),
    row("background", "Background"),
    row("effect", "Picture effect"),
    row("layout", "Page"),
  ]),
  tab("Site", "globe", [
    row("address", "Address", ["globe"]),
    row("github", "Connections", ["github", "github"]),
    row("account", "Account", ["user"]),
    row("reports", "Reports", ["alert"]),
  ]),
];

export type Tab = (typeof tabs)[number]["id"];
export type Section = (typeof tabs)[number]["sections"][number];

export interface SettingsLevel {
  tab: Tab;
  postId?: string | undefined;
  group?: Section["id"] | undefined;
}

/**
 * Find settings for a piece of a preview.
 *
 * @param part - Piece selected in a preview.
 * @returns Work tab for a post, tab and section for another piece,
 * or undefined if no setting matches.
 */
export function groupOf(part: Part) {
  if (part === "work") {
    return { tab: "Work" } satisfies SettingsLevel;
  }
  for (const { id, sections } of tabs) {
    const match = sections.find(({ parts }) => parts.includes(part));
    if (match !== undefined) {
      return { tab: id, group: match.id };
    }
  }
  return undefined;
}

/**
 * Find which field receives focus for a preview selection.
 *
 * @param part - Piece selected in a preview.
 * @param index - Zero-based position, used only for links.
 * @returns `data-field` attribute value for focus.
 */
export function fieldOf(part: Part, index: number) {
  if (part === "links") {
    return `social-${index}`;
  }
  const names: Partial<Record<Part, string>> = {
    work: "title",
    "post-count": "showPosts",
  };
  return names[part] ?? part;
}
