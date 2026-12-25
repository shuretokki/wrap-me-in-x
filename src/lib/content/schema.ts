import { z } from "zod";
import { ICON_SETS } from "#lib/icons/names.ts";
import type { IconSet } from "#lib/icons/names.ts";
import { PATTERNS } from "#lib/ink/patterns.ts";
import { GITHUB_LOGIN_PATTERN } from "./calendar.ts";
import { PLAYER_PROBLEM, readPlayer } from "./player.ts";
import { MAX_GITHUB_PROJECTS } from "./projects.ts";
import {
  EMPTY_POST,
  EMPTY_STEP,
  hasPostContent,
  MAX_STEP_PICTURES,
  MAX_STEPS,
  WORK_RESULT_LIMIT_CHARS,
  WORK_ROLE_LIMIT_CHARS,
} from "./work-fields.ts";

const text = z.string().trim().min(1);
const count = z.int().nonnegative();
const url = z.url({ protocol: /^https$/ });
const cvPath = /^\/media\/[\w.-]+\.pdf$/i;
export const mediaPathPattern =
  /^\/media\/[\w.-]+\.(?:webp|png|jpe?g|avif|pdf)$/i;
const picturePathPattern =
  /^\/media\/[\w.-]+\.(?:webp|png|jpe?g|avif)$/i;
const pictureSchema = z.strictObject({
  src: z.string().regex(picturePathPattern),
  /** Filled in from names when absent. */
  alt: text.optional(),
  width: z.int().positive(),
  height: z.int().positive(),
});

function optionalField<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (val) => (val === "" || val === null ? undefined : val),
    schema.optional(),
  );
}

/** Full address, or empty text for none. */
export const optionalAddress = optionalField(url);

/** Year, optionally with a month and a day. */
const partialDate = z.union([
  z.iso.date(),
  z.string().regex(/^\d{4}(?:-(?:0[1-9]|1[0-2]))?$/),
]);

/** Most ways to reach somebody. */
export const MAX_CONTACTS = 4;

/** One way to reach somebody. */
export const contactSchema = z.union([
  z.email(),
  z.string().regex(/^\+[\d\s-]{7,20}$/),
  url,
]);

/** Most characters that our studio takes for a bio. Files may hold more. */
export const BIO_LIMIT = 160;

/** Most roles in one profile. */
export const MAX_EXPERIENCE = 12;

/** Most characters in each footer line. */
export const FOOTER_LIMITS = { title: 80, text: 200 };

export const profileSchema = z.strictObject({
  name: text,
  handle: text,
  bio: text,
  aiTraining: z.boolean().optional(),
  /** Hidden when absent. */
  location: optionalField(text),
  github: optionalField(z.string().regex(GITHUB_LOGIN_PATTERN)),
  githubTab: z
    .strictObject({
      shown: z.boolean().optional(),
      projects: z.array(text).max(MAX_GITHUB_PROJECTS).optional(),
    })
    .optional(),
  /** Such as "Here since 2020". Hidden when absent. */
  since: optionalField(text),
  following: optionalField(count),
  followers: optionalField(count),
  /** Email addresses, phone numbers with country code, or links. */
  contact: optionalField(
    z.union([contactSchema, z.array(contactSchema).max(MAX_CONTACTS)]),
  ),
  footer: optionalField(
    z.strictObject({
      hidden: z.boolean().optional(),
      layout: optionalField(z.enum(["standard", "centered"])),
      /** Empty text hides a line. No text keeps our default. */
      title: z.string().trim().max(FOOTER_LIMITS.title).optional(),
      text: z.string().trim().max(FOOTER_LIMITS.text).optional(),
      art: optionalField(z.enum(["default", "image", "none"])),
      image: pictureSchema.optional(),
    }),
  ),
  /** Jobs, studies and other roles, newest first. */
  experience: optionalField(
    z
      .array(
        z.strictObject({
          role: text,
          place: optionalField(text),
          from: optionalField(partialDate),
          /** Still going on when absent. */
          to: optionalField(partialDate),
        }),
      )
      .max(MAX_EXPERIENCE),
  ),
  /** PDF beside our pictures, or a link to one. */
  cv: optionalField(z.union([z.string().regex(cvPath), url])),
  /** Places to find somebody: 8, and a main address of older files. */
  links: optionalField(
    z.array(z.strictObject({ url, label: optionalField(text) })).max(9),
  ),
  /** Main button beside a profile picture. */
  action: optionalField(
    z.strictObject({
      hidden: z.boolean().optional(),
      text: optionalField(text.max(16)),
      url: optionalField(url),
    }),
  ),
  /** Name of a tab that lists work. */
  workLabel: optionalField(text.max(20)),
  numbers: optionalField(
    z.array(z.enum(["following", "followers", "stars", "posts"])),
  ),
  banner: pictureSchema,
  avatar: pictureSchema,
});

const olderProfile = z.looseObject({
  url: z.string(),
  links: optionalField(z.array(z.unknown())),
});

/**
 * Move a main address of an older profile into its links.
 *
 * @param doc - Profile from a file or a stored draft.
 * @returns Profile with one list of links, or `doc` itself when it
 * holds no main address.
 */
export function joinLinks(doc: unknown) {
  const old = olderProfile.safeParse(doc);
  if (!old.success) {
    return doc;
  }
  const { url: main, links = [], ...rest } = old.data;
  const first = main === "" ? [] : [{ url: main }];
  return { ...rest, links: [...first, ...links] };
}

/** A profile as a file holds it. */
export const profileFileSchema = z.preprocess(joinLinks, profileSchema);

/** How a picture looks before a visitor taps it. */
const shows = optionalField(z.enum(["shader", "original"]));
const postWords = optionalField(
  z
    .string()
    .trim()
    .transform((val) => (val === "" ? undefined : val)),
);

const stepSchema = z
  .strictObject({
    title: postWords,
    text: postWords,
    pictures: z.array(pictureSchema).max(MAX_STEP_PICTURES),
  })
  .refine(
    ({ text, pictures }) => text !== undefined || pictures.length > 0,
    { path: ["text"], message: EMPTY_STEP },
  );

/** One piece of work, from a photograph to a research paper. */
export const workFields = z.strictObject({
  title: postWords,
  text: postWords,
  pinned: z.boolean().optional(),
  role: optionalField(text.max(WORK_ROLE_LIMIT_CHARS)),
  result: optionalField(text.max(WORK_RESULT_LIMIT_CHARS)),
  date: optionalField(partialDate),
  player: optionalField(
    z
      .string(PLAYER_PROBLEM)
      .trim()
      .refine((url) => readPlayer(url) !== undefined, PLAYER_PROBLEM),
  ),
  pictures: z.array(pictureSchema).max(12).default([]),
  steps: z.array(stepSchema).max(MAX_STEPS).optional(),
  compare: z.boolean().optional(),
  /** Replaces how a look shows pictures, for this post only. */
  shows,
  links: z
    .array(z.strictObject({ url, label: optionalField(text) }))
    .max(6)
    .default([]),
  /** Facts such as a client, a role or materials. */
  credits: z
    .array(z.strictObject({ label: text, value: text }))
    .max(8)
    .default([]),
});

export const workSchema = workFields.refine(hasPostContent, {
  path: ["title"],
  message: EMPTY_POST,
});

const hex = optionalField(
  z.string().regex(/^#(?:[\dA-Fa-f]{3}|[\dA-Fa-f]{6})$/),
);
const font = z.enum([
  "atkinson",
  "hanken",
  "inter",
  "space-grotesk",
  "bricolage",
  "newsreader",
  "instrument-serif",
  "jetbrains-mono",
  "vt323",
  "silkscreen",
  "pixelify",
  "jersey-10",
  "geist-pixel",
  "bitcount",
]);
/** Moving shaders behind a page. */
const BACKGROUNDS = [
  "noise",
  "warp",
  "dots",
  "waves",
  "ripple",
  "swirl",
] as const;
const pattern = optionalField(z.enum(PATTERNS));
const pixelSize = optionalField(z.int().min(1).max(12));
const palette = optionalField(
  z.strictObject({
    page: hex,
    text: hex,
    accent: hex,
    picture: hex,
    background: hex,
  }),
);

/** Shader of one picture. Nothing follows all other pictures. */
const ownEffect = optionalField(z.enum(["original", ...PATTERNS]));

const shape = optionalField(z.enum(["notched", "square", "round"]));
export const lookSchema = z.strictObject({
  bodyFont: optionalField(font),
  headingFont: optionalField(font),
  /** Follows headings when absent. */
  buttonFont: optionalField(font),
  background: optionalField(
    z.strictObject({
      /** Drawn over an image, or on its own without one. */
      effect: optionalField(z.enum(["none", "shader"])),
      /** Moving shader for a background without an image. */
      shader: z.preprocess(
        // older sites can name a shader that we removed as too slow.
        (val) => (val === "smoke" ? undefined : val),
        optionalField(z.enum(BACKGROUNDS)),
      ),
      speed: optionalField(z.number().min(0).max(4)),
      pattern,
      pixelSize,
      image: pictureSchema.optional(),
      /** Whether a moving shader also covers an image. */
      overlay: z.boolean().optional(),
      /** How strongly a background shows, where 1 is full. */
      strength: optionalField(z.number().min(0.1).max(1)),
    }),
  ),
  pictures: optionalField(
    z.strictObject({
      effect: optionalField(z.enum(["none", "shader"])),
      pattern,
      pixelSize,
      /** What a visitor sees first. */
      shows,
      /** Whether a tap switches between shader and original. */
      tap: z.boolean().optional(),
    }),
  ),
  /** How these pictures differ from all others. */
  banner: ownEffect,
  avatar: ownEffect,
  footer: ownEffect,
  /** Outline of buttons, menus and pictures. */
  shape,
  buttons: optionalField(
    z.strictObject({
      /** Where older sites keep their outline. */
      shape,
      color: optionalField(z.enum(["text", "accent", "light"])),
    }),
  ),
  icons: optionalField(z.enum(ICON_SETS)),
  topBar: optionalField(z.enum(["name", "tabs"])),
  motion: optionalField(z.enum(["on", "off"])),
  light: palette,
  dark: palette,
});

export type Look = z.infer<typeof lookSchema>;
export type Profile = z.infer<typeof profileSchema>;
/** One piece of work as its file holds it. */
export type WorkFile = z.input<typeof workSchema>;
/** A piece of work with a name that never changes. */
export type Work = z.infer<typeof workSchema> & { id: string };
export type Picture = z.infer<typeof pictureSchema>;

/** How a picture is drawn. */
export interface PictureEffect {
  effect: "none" | "shader";
  pattern: (typeof PATTERNS)[number];
  /** Side of one drawn pixel in CSS pixels. */
  pixelSize: number;
}

/** How a picture is drawn, and what a tap does. */
export interface PictureChoice extends PictureEffect {
  shows: "shader" | "original";
  tap: boolean;
}

/** Everything a template needs to show one person's site. */
export interface Site {
  /** What shows behind a template. */
  background: PictureEffect & {
    shader: (typeof BACKGROUNDS)[number];
    speed: number;
    image: Picture | undefined;
    overlay: boolean;
  };
  /** How every picture is drawn. */
  pictures: PictureChoice;
  banner: PictureChoice;
  avatar: PictureChoice;
  /** Closing part, or undefined when a site hides it. */
  footer:
    | {
        title: string;
        text: string;
        layout: "standard" | "centered";
        effect: PictureChoice;
        image: Picture | "default" | "none";
      }
    | undefined;
  /** Whether movement waits for a visitor to start it. */
  startsPaused: boolean;
  /** Whether a name bar sits above our tabs, or tabs stand alone. */
  topBar: "name" | "tabs";
  icons: IconSet;
  profile: Profile;
  /** Keep posts in owner order and include available GitHub stars. */
  work: Array<Work & { stars?: number }>;
}
