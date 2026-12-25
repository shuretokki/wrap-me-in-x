import type { Picture } from "#lib/content/schema.ts";

const known = new WeakMap<Picture, string>();

/**
 * Name each picture in a way that survives a new order.
 *
 * @param pictures - Pictures of one post.
 * @returns One unique key per picture, in that same order.
 */
export function pictureKeys(pictures: Array<Picture>) {
  const seen = new Map<string, number>();
  return pictures.map((picture) => {
    const key = known.get(picture) ?? crypto.randomUUID();
    known.set(picture, key);
    // one picture object can show up twice, such as our empty one.
    const nth = seen.get(key) ?? 0;
    seen.set(key, nth + 1);
    return `${key}-${nth}`;
  });
}
