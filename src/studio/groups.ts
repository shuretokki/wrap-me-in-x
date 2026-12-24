import type { Part } from "./messages";

/** Settings of each tab, in small groups that fit a phone. */
export const groups = {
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
    ["pictures", "Pictures"],
    ["links", "Links"],
    ["credits", "Credits"],
  ],
  Look: [
    ["colours", "Colours"],
    ["fonts", "Fonts"],
    ["background", "Background"],
    ["effect", "Pictures"],
    ["buttons", "Buttons"],
    ["motion", "Motion"],
  ],
} as const;

export type Tab = keyof typeof groups;

/** Which group holds each piece of a page. */
export const groupOf: Record<Part, string> = {
  banner: "pictures",
  avatar: "pictures",
  name: "text",
  handle: "text",
  bio: "text",
  location: "details",
  url: "details",
  since: "details",
  links: "details",
  numbers: "details",
  experience: "experience",
  work: "text",
  action: "action",
  footer: "footer",
};
