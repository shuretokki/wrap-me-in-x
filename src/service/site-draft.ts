import { err, ok } from "neverthrow";
import type { Result } from "neverthrow";
import { z } from "zod";
import {
  lookSchema,
  mediaPathPattern,
  profileFileSchema,
  workSchema,
} from "#lib/content/schema.ts";
import {
  SHARE_HEIGHT_PX,
  SHARE_WIDTH_PX,
} from "#lib/content/share-picture.ts";
import type { SiteDocuments } from "#lib/content/site.ts";
import {
  hasSteps,
  MAX_POSTS,
  MAX_THREADS,
  THREAD_LIMIT,
} from "#lib/content/work-fields.ts";
import { threadKey } from "#service/thread-address.ts";

export const maxDraftKb = 500;

const MAX_ID_CHARS = 64;
const MAX_SITE_ERRORS = 20;

const workEntrySchema = workSchema.safeExtend({
  id: z
    .string()
    .min(1)
    .max(MAX_ID_CHARS)
    .regex(/^[A-Za-z0-9._-]+$/u),
});
const workEntriesSchema = z
  .array(workEntrySchema)
  .refine(
    (work) => work.filter(hasSteps).length <= MAX_THREADS,
    THREAD_LIMIT,
  )
  .superRefine((work, ctx) => {
    const ids = new Set<string>();
    const threads = new Set<string>();
    for (const [idx, post] of work.entries()) {
      const { id } = post;
      if (ids.has(id)) {
        ctx.addIssue({
          code: "custom",
          path: [idx, "id"],
          message: "Give each work entry a different ID.",
        });
      }
      ids.add(id);
      if (hasSteps(post)) {
        const key = threadKey(id);
        if (key === "" || threads.has(key)) {
          ctx.addIssue({
            code: "custom",
            path: [idx, "id"],
            message: "Give each thread a different start to its ID.",
          });
        }
        threads.add(key);
      }
    }
  });
/** Documents of one site, as our server accepts them. */
export const siteSchema = z.strictObject({
  profile: profileFileSchema,
  look: lookSchema,
  work: z.array(z.unknown()).max(MAX_POSTS).pipe(workEntriesSchema),
  shares: z
    .record(
      z.string().regex(mediaPathPattern),
      z.strictObject({
        src: z.string().regex(/^\/media\/[a-f\d]{64}\.jpg$/),
        width: z.literal(SHARE_WIDTH_PX),
        height: z.literal(SHARE_HEIGHT_PX),
      }),
    )
    .refine((shares) => Object.keys(shares).length <= MAX_THREADS + 1)
    .optional(),
});

/**
 * Check site documents after picture uploads.
 *
 * @param doc - Site documents received from a browser.
 * @returns Checked documents or up to 20 messages with field paths.
 */
export function checkSite(
  doc: unknown,
): Result<SiteDocuments, Array<string>> {
  const res = siteSchema.safeParse(doc);
  if (res.success) {
    return ok(res.data);
  }
  return err(
    res.error.issues.slice(0, MAX_SITE_ERRORS).map((issue) => {
      const path = issue.path.length === 0 ? ["site"] : issue.path;
      const field = path.map(String).join(".");
      const note =
        issue.code === "unrecognized_keys"
          ? "Remove fields this site does not use."
          : issue.message;
      return `${field}: ${note}`;
    }),
  );
}

/**
 * Collect local media paths, including references in hidden sections.
 *
 * @param docs - Checked look, profile and work.
 * @returns Distinct local media paths, including a local CV if present.
 */
export function picturesOf(docs: SiteDocuments): Array<string> {
  const { profile, look, work } = docs;
  const paths = [
    profile.banner.src,
    profile.avatar.src,
    ...work.flatMap(({ pictures, steps }) => [
      ...pictures.map(({ src }) => src),
      ...(steps ?? []).flatMap((el) =>
        el.pictures.map(({ src }) => src),
      ),
    ]),
    profile.footer?.image?.src,
    look.background?.image?.src,
    profile.cv,
    ...Object.values(docs.shares ?? {}).map(({ src }) => src),
  ];
  const local = paths.filter(
    (src): src is string =>
      src !== undefined && mediaPathPattern.test(src),
  );
  return [...new Set(local)];
}
