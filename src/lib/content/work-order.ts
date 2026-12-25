import type { Site } from "#lib/content/schema.ts";

// a page loads this file, which must stay free of our schemas.
export const MAX_PINNED = 4;

/**
 * Place up to four pins first and keep owner order in each group.
 *
 * @param work - Posts in owner order.
 * @returns Each post with its visible pin state, in display order.
 */
export function orderWork<T extends { pinned?: boolean | undefined }>(
  work: ReadonlyArray<T>,
) {
  const pins: Array<{ entry: T; pinned: boolean }> = [];
  const rest: typeof pins = [];
  for (const entry of work) {
    if (entry.pinned === true && pins.length < MAX_PINNED) {
      pins.push({ entry, pinned: true });
    } else {
      rest.push({ entry, pinned: false });
    }
  }
  return [...pins, ...rest];
}

type Post = Site["work"][number];

/**
 * Prepare a step to display with its parent post's picture effect.
 *
 * @param post - Parent post that supplies its ID and picture effect.
 * @param step - Thread step that supplies its title, text and pictures.
 * @param index - Zero-based position in its parent thread.
 * @returns A post with a derived ID and empty links and credits.
 */
export function stepPost(
  post: Post,
  step: NonNullable<Post["steps"]>[number],
  index: number,
): Post {
  return {
    ...step,
    id: `${post.id}-step-${index + 1}`,
    shows: post.shows,
    links: [],
    credits: [],
  };
}
