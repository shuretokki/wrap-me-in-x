export const MAX_POSTS = 100;
export const MAX_THREADS = 20;
export const MAX_STEPS = 12;
export const MAX_STEP_PICTURES = 4;
export const WORK_ROLE_LIMIT_CHARS = 80;
export const WORK_RESULT_LIMIT_CHARS = 80;

export const EMPTY_POST = "Add a title, text, a picture, or a player.";
export const EMPTY_STEP = "Add text or a picture to this step.";
export const THREAD_LIMIT = `Up to ${MAX_THREADS} posts with steps.`;

export function hasSteps(post: {
  steps?: ReadonlyArray<unknown> | undefined;
}) {
  return (post.steps?.length ?? 0) > 0;
}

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
