/**
 * Move a large title onto a small one, letter on letter.
 *
 * Both titles need one line height and no vertical padding. A large
 * title needs its `transform-origin` in its top left corner.
 *
 * @param large - Title at rest.
 * @param small - Title to match.
 * @returns CSS `transform` for a large title.
 */
export function matchTitle(
  large: HTMLElement,
  small: HTMLElement,
) {
  const [from, to] = [large, small].map((el) => {
    const { left, top } = el.getBoundingClientRect();
    const css = getComputedStyle(el);
    return {
      left,
      top,
      size: Number.parseFloat(css.fontSize),
      pad: Number.parseFloat(css.paddingLeft),
    };
  });
  if (from === undefined || to === undefined) {
    return "none";
  }
  const scale = to.size / from.size;
  const x = to.left + to.pad - from.left - from.pad * scale;
  return `translate(${x}px, ${to.top - from.top}px) scale(${scale})`;
}
