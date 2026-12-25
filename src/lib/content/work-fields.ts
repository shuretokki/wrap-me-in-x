export const MAX_POSTS = 100;
export const WORK_ROLE_LIMIT_CHARS = 80;
export const WORK_RESULT_LIMIT_CHARS = 80;

export const EMPTY_POST = "Add a title, text, a picture, or a player.";

/**
 * Check for content that can stand on its own in a post.
 *
 * @param post - Text fields and pictures that passed validation.
 * @returns True when at least one content field is present.
 */
export function hasPostContent(post: {
  title?: string | undefined;
  text?: string | undefined;
  player?: string | undefined;
  pictures: ReadonlyArray<unknown>;
}) {
  return (
    post.title !== undefined ||
    post.text !== undefined ||
    post.player !== undefined ||
    post.pictures.length > 0
  );
}
