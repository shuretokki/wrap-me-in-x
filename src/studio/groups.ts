import type glyphs from "./glyphs.json";
import type { Part } from "./messages";

type Glyph = keyof typeof glyphs;

function row<Id extends string>(
  id: Id,
  name: string,
  [icon, ...parts]: [Glyph, ...Array<Part>],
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
    row("bio", "Name and bio", ["user", "name", "handle", "bio"]),
    row("facts", "Facts", [
      "calendar",
      "location",
      "since",
      "numbers",
      "cv",
    ]),
    row("action", "Links and button", ["link", "action", "links"]),
    row("experience", "Experience", ["briefcase", "experience"]),
    row("footer", "Footer", ["file", "footer"]),
  ]),
  tab("Work", "briefcase", [
    row("text", "Text", ["file", "work"]),
    row("pictures", "Pictures", ["image"]),
    row("player", "Video or sound", ["phone"]),
    row("thread", "Thread", ["mail"]),
    row("links", "Links", ["link"]),
    row("credits", "Credits", ["user"]),
  ]),
  tab("Look", "swatch", [
    row("colours", "Colours", ["swatch"]),
    row("buttons", "Buttons", ["adjust"]),
    row("fonts", "Fonts", ["pencil"]),
    row("shape", "Shape", ["image"]),
    row("icons", "Icons", ["eye"]),
    row("background", "Background", ["image"]),
    row("effect", "Picture effect", ["image"]),
    row("layout", "Page", ["file"]),
    row("motion", "Motion", ["adjust"]),
  ]),
  tab("Site", "plug", [
    row("github", "Connections", ["github", "github"]),
  ]),
];

export type Tab = (typeof tabs)[number]["id"];
export type Section = (typeof tabs)[number]["sections"][number];

export interface SettingsLevel {
  tab: Tab;
  group?: Section["id"];
}

/**
 * Find which section edits a piece of a page.
 *
 * @param part - Piece selected in a preview.
 * @returns Tab and section ID, or undefined if no section matches.
 */
export function groupOf(part: Part) {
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
  return part === "work" ? "title" : part;
}
