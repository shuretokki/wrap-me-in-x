/** Icon sets that an owner can choose. */
export const ICON_SETS = [
  "pixelarticons",
  "lucide",
  "phosphor",
  "hugeicons",
] as const;

export type IconSet = (typeof ICON_SETS)[number];

export const DEFAULT_ICONS: IconSet = "pixelarticons";

/** Every icon that a page can show. */
export const ICON_NAMES = [
  "pin",
  "pinned",
  "calendar",
  "link",
  "external",
  "download",
  "mail",
  "star",
  "sun",
  "moon",
  "more",
  "close",
  "left",
  "right",
  "play",
  "pause",
  "plus",
  "commit",
  "pull",
  "release",
  "issue",
  "comment",
  "github",
  "instagram",
  "linkedin",
  "youtube",
  "facebook",
  "discord",
  "telegram",
  "tiktok",
  "whatsapp",
  "bluesky",
] as const;

export type IconName = (typeof ICON_NAMES)[number];

/** One shape of an icon, with its SVG settings. */
export interface IconShape {
  tag: string;
  attrs: Record<string, string>;
}

/** One icon on a square of its own size. */
export interface IconDrawing {
  size: number;
  shapes: Array<IconShape>;
}

/** Icons of one set, by name. */
export type IconPack = Record<IconName, IconDrawing>;
