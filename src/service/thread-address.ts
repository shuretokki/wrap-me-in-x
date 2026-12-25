import { postName } from "#lib/content/post-name.ts";
import type { SiteDocuments } from "#lib/content/site.ts";

const THREAD_KEY_MAX_CHARS = 8;
const SLUG_WORDS_MAX_CHARS = 64;

/**
 * Derive a key that survives title changes.
 *
 * @param id - Validated post ID.
 * @returns First eight letters and digits, or fewer for a shorter ID.
 */
export function threadKey(id: string) {
  return id
    .replaceAll(/[^A-Za-z0-9]/g, "")
    .slice(0, THREAD_KEY_MAX_CHARS);
}

/**
 * Write a readable address that ends with a stable key.
 *
 * @param post - Post with its stable ID and display words.
 * @returns Address segment with title words, a hyphen and a key.
 */
export function threadSlug(post: SiteDocuments["work"][number]) {
  const words = postName(post)
    .normalize("NFKD")
    .replaceAll(/\p{Mark}/gu, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .slice(0, SLUG_WORDS_MAX_CHARS)
    .replaceAll(/^-|-$/g, "");
  return `${words === "" ? "post" : words}-${threadKey(post.id)}`;
}

/**
 * Read a key from an address segment.
 *
 * @param slug - Final segment of a hosted path.
 * @returns Key, or undefined for a malformed segment.
 */
export function keyFromSlug(slug: string) {
  return /-([A-Za-z0-9]{1,8})$/.exec(slug)?.[1];
}
