/**
 * Copy a headline into a canvas, exactly where a page shows it.
 *
 * Load its font first, because a canvas never waits for one.
 *
 * @param canvas - Canvas to fill. Its old content is lost.
 * @param heading - Element with one child element for each line.
 * @param size - Shape of a screen in CSS pixels, and pixels in each.
 */
export function drawTitle(
  canvas: HTMLCanvasElement,
  heading: HTMLElement,
  size: { width: number; height: number; density: number },
) {
  canvas.width = Math.round(size.width * size.density);
  canvas.height = Math.round(size.height * size.density);
  const ctx = canvas.getContext("2d");
  if (ctx === null) {
    return;
  }
  const css = getComputedStyle(heading);
  ctx.scale(size.density, size.density);
  ctx.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
  ctx.letterSpacing = css.letterSpacing;
  for (const line of heading.children) {
    const { left, top, height } = line.getBoundingClientRect();
    const text = line.textContent.trim();
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } =
      ctx.measureText(text);
    ctx.fillText(text, left, top + scrollY + (height + up - down) / 2);
  }
}
