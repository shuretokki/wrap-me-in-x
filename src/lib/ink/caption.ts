interface Spot {
  x: number;
  y: number;
}

/** Where a caption block starts before it travels to its resting place. */
export interface Caption extends Spot {
  scale: number;
  /** Visible width before scaling, in CSS pixels. */
  width: number;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Match a large caption's title to a small one, letter on letter.
 *
 * Both titles need one line height and no vertical padding.
 *
 * @param block - Caption block that holds a large title.
 * @param small - Title on a thumbnail.
 * @returns Start of this block, or undefined if it has no title.
 */
export function matchTitles(
  block: HTMLElement,
  small: HTMLElement,
): Caption | undefined {
  const large = block.querySelector("h2");
  if (large === null) {
    return undefined;
  }
  const box = small.getBoundingClientRect();
  const css = getComputedStyle(small);
  const scale =
    Number.parseFloat(css.fontSize) /
    Number.parseFloat(getComputedStyle(large).fontSize);
  const x =
    box.left +
    Number.parseFloat(css.paddingLeft) -
    large.offsetLeft * scale;
  const y = box.top - large.offsetTop * scale;
  return { x, y, scale, width: (box.right - x) / scale };
}

/**
 * Place a caption block between its start and its resting place.
 *
 * @param start - Where this block starts.
 * @param home - Resting place of its top left corner, and its full width.
 * @param progress - Travel from 0 at its start to 1 at rest.
 * @returns CSS `transform` from this resting place, and `clip-path` that hides everything right of a title at first.
 */
export function placeCaption(
  start: Caption,
  home: Spot & { width: number },
  progress: number,
) {
  const x = mix(start.x, home.x, progress) - home.x;
  const y = mix(start.y, home.y, progress) - home.y;
  const scale = mix(start.scale, 1, progress);
  const hidden =
    Math.max(0, home.width - start.width) * (1 - progress);
  return {
    transform: `translate(${x}px, ${y}px) scale(${scale})`,
    clipPath: `inset(0 ${hidden}px 0 0)`,
  };
}
