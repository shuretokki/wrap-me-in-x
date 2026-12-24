import { getContext, hasContext, setContext } from "svelte";
import type { Site } from "../content/schema";
import { pictureEffect } from "../content/site";

type Pictures = Site["pictures"];

const KEY = "picture-effect";

/**
 * Choose how pictures below this component are drawn.
 *
 * @param read - Reads a site's current choice.
 */
export function setPictureEffect(read: () => Pictures) {
  setContext(KEY, read);
}

/**
 * Find how a picture should be drawn.
 *
 * @returns Reader of a site's choice, or of our default outside a
 * template.
 */
export function getPictureEffect(): () => Pictures {
  return hasContext(KEY)
    ? getContext<() => Pictures>(KEY)
    : () => ({
        ...pictureEffect(undefined),
        shows: "shader",
        tap: true,
      });
}
