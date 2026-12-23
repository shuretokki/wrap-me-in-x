interface Size {
  width: number;
  height: number;
}

interface Box extends Size {
  left: number;
  top: number;
}

/**
 * Find which share of a picture covers a canvas.
 *
 * @param canvas - Canvas size in CSS pixels.
 * @param picture - Natural picture size in pixels.
 * @returns Visible share of this picture on each axis, up to 1.
 */
export function coverShare(canvas: Size, picture: Size) {
  const scale = Math.max(
    canvas.width / picture.width,
    canvas.height / picture.height,
  );
  return {
    x: canvas.width / (picture.width * scale),
    y: canvas.height / (picture.height * scale),
  };
}

const move = (x: number, y: number) =>
  `translate(${x}px, ${y}px)`;

/**
 * Shrink a full screen to a smaller window with movement alone.
 *
 * Nest three boxes of full size. Both outer boxes hide what overflows.
 * Moving each box shows only this window, with a picture centered in it.
 *
 * @param screen - Full size in CSS pixels.
 * @param to - Window inside this screen.
 * @returns CSS `transform` for an outer box, a middle box and a picture.
 */
export function windowShift(screen: Size, to: Box) {
  const right = screen.width - to.left - to.width;
  const bottom = screen.height - to.top - to.height;
  return {
    outer: move(to.left, to.top),
    middle: move(-to.left - right, -to.top - bottom),
    picture: move((to.left + right) / 2, (to.top + bottom) / 2),
  };
}
