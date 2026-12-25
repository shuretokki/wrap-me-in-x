import { getContext, hasContext, setContext } from "svelte";
import type { PictureChoice } from "#lib/content/schema.ts";
import { pictureEffect } from "#lib/content/site.ts";

const KEY = "picture-effect";
const AVATAR_KEY = "avatar-effect";

/**
 * Choose how pictures below this component are drawn.
 *
 * @param read - Reads a site's current choice.
 */
export function setPictureEffect(read: () => PictureChoice) {
  setContext(KEY, read);
}

/**
 * Find how a picture should be drawn.
 *
 * @returns Reader of a site's choice, or of our default outside a
 * template.
 */
export function getPictureEffect(): () => PictureChoice {
  return hasContext(KEY)
    ? getContext<() => PictureChoice>(KEY)
    : () => ({
        ...pictureEffect(undefined),
        shows: "shader",
        tap: true,
      });
}

/**
 * Choose how small profile pictures below this component are drawn.
 *
 * @param read - Reads a site's current choice.
 */
export function setAvatarEffect(read: () => PictureChoice) {
  setContext(AVATAR_KEY, read);
}

/**
 * Find how a small profile picture should be drawn.
 *
 * @returns Reader of its own choice, or of any picture's choice.
 */
export function getAvatarEffect() {
  return hasContext(AVATAR_KEY)
    ? getContext<() => PictureChoice>(AVATAR_KEY)
    : getPictureEffect();
}
