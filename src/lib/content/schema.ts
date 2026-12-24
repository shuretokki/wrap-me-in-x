import { z } from "zod";

const text = z.string().trim().min(1);
const count = z.int().nonnegative();
const url = z.url({ protocol: /^https$/ });
export const picturePathPattern =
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

const contact = z.union([
  z.email(),
  z.string().regex(/^\+[\d\s-]{7,20}$/),
  url,
]);

export const profileSchema = z.strictObject({
  name: text,
  handle: text,
  bio: text,
  location: text,
  url,
  github: optionalField(
    z.string().regex(/^[a-z\d](?:-?[a-z\d]){0,38}$/i),
  ),
  since: text,
  following: optionalField(count),
  followers: optionalField(count),
  /** Email address, phone number with country code, or link. */
  contact: optionalField(contact),
  /** Name of a tab that lists work. */
  workLabel: optionalField(text.max(20)),
  numbers: optionalField(
    z.array(z.enum(["following", "followers", "stars", "posts"])),
  ),
  banner: pictureSchema,
  avatar: pictureSchema,
});

/** One piece of work, from a photograph to a research paper. */
export const workSchema = z.strictObject({
  title: text,
  text: optionalField(text),
  date: optionalField(
    z.union([
      z.iso.date(),
      z.string().regex(/^\d{4}(?:-(?:0[1-9]|1[0-2]))?$/),
    ]),
  ),
  pictures: z.array(pictureSchema).max(12).default([]),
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

const hex = optionalField(
  z.string().regex(/^#(?:[\da-f]{3}|[\da-f]{6})$/i),
);
const font = z.enum([
  "atkinson",
  "hanken",
  "pixelify",
  "jersey-10",
  "geist-pixel",
  "bitcount",
]);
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

export const lookSchema = z.strictObject({
  bodyFont: optionalField(font),
  headingFont: optionalField(font),
  /** Follows headings when absent. */
  buttonFont: optionalField(font),
  background: optionalField(
    z.strictObject({
      /** Drawn over an image, or on its own without one. */
      effect: optionalField(z.enum(["none", "shader"])),
      speed: optionalField(z.number().min(0).max(4)),
      pixelSize,
      image: pictureSchema.optional(),
    }),
  ),
  pictures: optionalField(
    z.strictObject({
      effect: z.enum(["none", "shader"]),
      pixelSize,
    }),
  ),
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

/** Everything a template needs to show one person's site. */
export interface Site {
  /** What shows behind a template. */
  background: {
    effect: "none" | "shader";
    speed: number;
    pixelSize: number;
    image: Picture | undefined;
  };
  /** How every picture is drawn. */
  pictures: { effect: "none" | "shader"; pixelSize: number };
  /** Whether movement waits for a visitor to start it. */
  startsPaused: boolean;
  /** Whether a name bar sits above our tabs, or tabs stand alone. */
  topBar: "name" | "tabs";
  profile: Profile;
  /** Work in display order, with stars where GitHub gave some. */
  work: Array<Work & { stars?: number }>;
}
