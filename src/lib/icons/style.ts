import { getContext, hasContext, setContext } from "svelte";
import { DEFAULT_ICONS } from "./names";
import type { IconSet } from "./names";

const KEY = "icon-set";

/**
 * Choose a set for icons below this component.
 *
 * @param read - Reads a site's current choice.
 */
export function setIconSet(read: () => IconSet) {
  setContext(KEY, read);
}

/**
 * Find which set an icon belongs to.
 *
 * @returns Reader of a site's choice, or of our default outside a
 * template.
 */
export function getIconSet(): () => IconSet {
  return hasContext(KEY)
    ? getContext<() => IconSet>(KEY)
    : () => DEFAULT_ICONS;
}
