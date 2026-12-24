import { z } from "zod";

const text = z.string().trim().min(1);
const count = z.int().nonnegative();
const url = z.url({ protocol: /^https$/ });
export const picturePathPattern =
  /^\/media\/[\w.-]+\.(?:webp|png|jpe?g|avif)$/i;
const pictureSchema = z.strictObject({
  src: z.string().regex(picturePathPattern),
  alt: text,
  width: z.int().positive(),
  height: z.int().positive(),
});

function optionalField<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (val) => (val === "" || val === null ? undefined : val),
    schema.optional(),
  );
}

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
  numbers: optionalField(
    z.array(z.enum(["following", "followers", "stars", "projects"])),
  ),
  banner: pictureSchema,
  avatar: pictureSchema,
});

export const projectSchema = z.strictObject({
  name: text,
  date: z.iso.date(),
  text,
  madeWith: text,
  stars: count,
  url,
  link: z.strictObject({ label: text, url }).optional(),
  picture: pictureSchema,
});

const hex = optionalField(
  z.string().regex(/^#(?:[\da-f]{3}|[\da-f]{6})$/i),
);
const palette = optionalField(
  z.strictObject({
    page: hex,
    text: hex,
    accent: hex,
    picture: hex,
    clouds: hex,
  }),
);

export const lookSchema = z.strictObject({
  bodyFont: optionalField(
    z.enum([
      "atkinson",
      "hanken",
      "jersey-10",
      "bitcount",
      "geist-pixel",
    ]),
  ),
  headingFont: optionalField(
    z.enum(["pixelify", "jersey-10", "geist-pixel", "atkinson"]),
  ),
  background: optionalField(z.enum(["clouds", "plain"])),
  topBar: optionalField(z.enum(["name", "tabs"])),
  motion: optionalField(z.enum(["on", "off"])),
  light: palette,
  dark: palette,
});

export type Look = z.infer<typeof lookSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type Project = z.infer<typeof projectSchema>;
export type Picture = z.infer<typeof pictureSchema>;

/** Everything a template needs to show one person's site. */
export interface Site {
  /** Artwork behind a template. */
  background: "clouds" | "plain";
  /** Whether movement waits for a visitor to start it. */
  startsPaused: boolean;
  /** Whether a name bar sits above our tabs, or tabs stand alone. */
  topBar: "name" | "tabs";
  profile: Profile;
  /** Projects, newest first. */
  projects: Array<Project>;
}
