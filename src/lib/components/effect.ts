import { getContext, hasContext, setContext } from "svelte";
import type { Site } from "../content/schema";

const KEY = "picture-effect";
type Effect = Site["pictures"];

/**
 * Choose how pictures below this component are drawn.
 *
 * @param read - Reads a site's current choice.
 */
export function setPictureEffect(read: () => Effect) {
  setContext(KEY, read);
}

/**
 * Find how a picture should be drawn.
 *
 * @returns Reader of a site's choice, or of our default outside a
 * template.
 */
export function getPictureEffect(): () => Effect {
  return hasContext(KEY)
    ? getContext<() => Effect>(KEY)
    : () => ({ effect: "shader", pixelSize: 2 });
}
