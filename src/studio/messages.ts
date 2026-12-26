import { z } from "zod";
import type { SiteDocuments } from "#lib/content/site.ts";

const partSchema = z.enum([
  "banner",
  "avatar",
  "name",
  "handle",
  "bio",
  "location",
  "since",
  "links",
  "cv",
  "post-count",
  "experience",
  "work",
  "github",
  "action",
  "footer",
]);

/** Piece of a page that opens its own settings. */
export type Part = z.infer<typeof partSchema>;

const markSchema = z.object({
  type: z.literal("mark"),
  part: partSchema,
  idx: z.int().nonnegative(),
  alternatives: z.array(partSchema).optional(),
});
const roomSchema = z.object({
  type: z.literal("room"),
  bottom: z.int().nonnegative(),
});
const clearSchema = z.object({ type: z.literal("clear") });

/** Messages that a studio sends into its preview. */
export type ToPreview =
  | {
      type: "show";
      docs: SiteDocuments;
      css: string;
      dark: boolean;
      editing: boolean;
      github: boolean;
      /** ID of a post whose thread our studio opens. */
      thread: string | false | undefined;
    }
  | z.infer<typeof markSchema>
  | z.infer<typeof roomSchema>
  | z.infer<typeof clearSchema>;

const previewControlSchema = z.discriminatedUnion("type", [
  markSchema,
  roomSchema,
  clearSchema,
]);

/**
 * Read a message from this preview's parent studio.
 *
 * @param e - Browser message event.
 * @returns A message, or undefined for an invalid sender or control.
 */
export function readToPreview(e: MessageEvent<ToPreview>) {
  if (e.origin !== location.origin || e.source !== window.parent) {
    return undefined;
  }
  return e.data.type === "show"
    ? e.data
    : previewControlSchema.safeParse(e.data).data;
}

const fromPreview = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ready") }),
  z.object({ type: z.literal("theme"), dark: z.boolean() }),
  z.object({
    type: z.literal("pick"),
    part: partSchema,
    idx: z.int().nonnegative(),
  }),
]);

/** Messages that a preview sends back. */
export type FromPreview = z.infer<typeof fromPreview>;

/**
 * Read a message from this studio's own preview.
 *
 * @param e - Browser message.
 * @param from - Preview window.
 * @returns A known message, or undefined for anything else.
 */
export function readFromPreview(
  e: MessageEvent<unknown>,
  from: Window | null | undefined,
) {
  return e.origin === location.origin && e.source === from
    ? fromPreview.safeParse(e.data).data
    : undefined;
}
