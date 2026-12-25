import type { Part } from "./messages";

type Group = readonly [id: string, label: string];

/** Settings of each tab, in small groups that fit a phone. */
export const groups: Record<
  "Profile" | "Work" | "Integrations" | "Look",
  readonly [Group, ...Array<Group>]
> = {
  Profile: [
    ["text", "Text"],
    ["pictures", "Pictures"],
    ["details", "Details"],
    ["experience", "Experience"],
    ["action", "Button"],
    ["footer", "Footer"],
  ],
  Work: [
    ["text", "Text"],
    ["thread", "Thread"],
    ["player", "Video or sound"],
    ["pictures", "Pictures"],
    ["links", "Links"],
    ["credits", "Credits"],
  ],
  Integrations: [["github", "GitHub"]],
  Look: [
    ["colours", "Colours"],
    ["fonts", "Fonts"],
    ["shape", "Shape"],
    ["icons", "Icons"],
    ["background", "Background"],
    ["effect", "Pictures"],
    ["buttons", "Buttons"],
    ["layout", "Layout"],
    ["motion", "Motion"],
  ],
};

export type Tab = keyof typeof groups;

export const tabs: Array<
  [tab: Tab, icon: "user" | "briefcase" | "plug" | "swatch"]
> = [
  ["Profile", "user"],
  ["Work", "briefcase"],
  ["Integrations", "plug"],
  ["Look", "swatch"],
];

/** Which group holds each piece of a page. */
export const groupOf: Record<Part, string> = {
  banner: "pictures",
  avatar: "pictures",
  name: "text",
  handle: "text",
  bio: "text",
  location: "details",
  since: "details",
  links: "details",
  cv: "details",
  numbers: "details",
  experience: "experience",
  work: "text",
  github: "github",
  action: "action",
  footer: "footer",
};

/**
 * Name a field that changes one piece of a page.
 *
 * @param part - Piece of a page.
 * @param idx - Position among pieces of this kind.
 * @returns Name as a data-field attribute holds it.
 */
export function fieldOf(part: Part, idx: number) {
  if (part === "links") {
    return `social-${idx}`;
  }
  return part === "work" ? "title" : part;
}
