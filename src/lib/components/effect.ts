import { getContext, hasContext, setContext } from "svelte";
import type { PictureEffect } from "../content/schema";
import { pictureEffect } from "../content/site";

const KEY = "picture-effect";

/**
 * Choose how pictures below this component are drawn.
 *
 * @param read - Reads a site's current choice.
 */
export function setPictureEffect(read: () => PictureEffect) {
  setContext(KEY, read);
}

/**
 * Find how a picture should be drawn.
 *
 * @returns Reader of a site's choice, or of our default outside a
 * template.
 */
export function getPictureEffect(): () => PictureEffect {
  return hasContext(KEY)
    ? getContext<() => PictureEffect>(KEY)
    : () => pictureEffect(undefined);
}
