import type { Picture } from "#lib/content/schema.ts";

/** Empty picture that a new post starts with. */
export const blank: Picture = {
  src: `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1024" fill="none" stroke="#000" stroke-width="24"><path fill="#fff" stroke="none" d="M0 0h1536v1024H0z"/><path d="M588 352h360v320H588zM588 624l120-120 88 88 56-56 96 96"/><path fill="#000" stroke="none" d="M828 412h48v48h-48z"/></svg>',
  )}`,
  width: 1536,
  height: 1024,
};

/**
 * Tell whether nobody chose a picture yet.
 *
 * @param picture - Picture of a post.
 * @returns True for our empty picture.
 */
export function isBlank(picture: Picture) {
  return picture.src === blank.src;
}
