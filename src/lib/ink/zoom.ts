interface Size {
  width: number;
  height: number;
}

interface Box extends Size {
  left: number;
  top: number;
}

/** Growth of a thumbnail toward a full canvas. */
export interface Zoom {
  /** Thumbnail position inside this canvas, in CSS pixels. */
  from: Box;
  /** Growth from 0 at this thumbnail to 1 at a full canvas. */
  progress: number;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function cover(box: Box, picture: Size) {
  return {
    x: box.left + box.width / 2,
    y: box.top + box.height / 2,
    scale: Math.max(
      box.width / picture.width,
      box.height / picture.height,
    ),
  };
}

/**
 * Find which part of a picture a canvas shows.
 *
 * A picture covers its thumbnail at one end and its canvas at another.
 *
 * @param canvas - Canvas size in CSS pixels.
 * @param picture - Natural picture size in pixels.
 * @param zoom - Growth from a thumbnail. Leave it out to cover this canvas.
 * @returns Visible share of this picture on each axis, an offset from its center in picture sizes, and a dot grid origin that matches its thumbnail.
 */
export function placePicture(
  canvas: Size,
  picture: Size,
  zoom?: Zoom,
) {
  const to = cover({ left: 0, top: 0, ...canvas }, picture);
  const from =
    zoom === undefined ? to : cover(zoom.from, picture);
  const t = zoom?.progress ?? 1;
  const { left, top } = zoom?.from ?? { left: 0, top: 0 };
  const scale = mix(from.scale, to.scale, t);
  const width = picture.width * scale;
  const height = picture.height * scale;
  return {
    grid: { x: left, y: top },
    crop: { x: canvas.width / width, y: canvas.height / height },
    shift: {
      x: (canvas.width / 2 - mix(from.x, to.x, t)) / width,
      y: (canvas.height / 2 - mix(from.y, to.y, t)) / height,
    },
  };
}

/**
 * Measure how far a growing window still is from each canvas edge.
 *
 * @param canvas - Canvas size in CSS pixels.
 * @param zoom - Growth from a thumbnail.
 * @returns Gap at each side in CSS pixels, all 0 for a full canvas.
 */
export function windowGaps(canvas: Size, zoom: Zoom) {
  const { from, progress } = zoom;
  const rest = 1 - progress;
  return {
    top: from.top * rest,
    right: (canvas.width - from.left - from.width) * rest,
    bottom: (canvas.height - from.top - from.height) * rest,
    left: from.left * rest,
  };
}

/**
 * Find which whole pixels of a canvas a growing window shows.
 *
 * @param canvas - Canvas size in CSS pixels.
 * @param zoom - Growth from a thumbnail. Leave it out for a full canvas.
 * @returns Smallest area that covers this window, clamped to its canvas.
 */
export function visibleArea(canvas: Size, zoom?: Zoom) {
  if (zoom === undefined) {
    return { x: 0, y: 0, ...canvas };
  }
  const gaps = windowGaps(canvas, zoom);
  const x = Math.max(0, Math.floor(gaps.left));
  const y = Math.max(0, Math.floor(gaps.top));
  const right = Math.max(0, Math.floor(gaps.right));
  const bottom = Math.max(0, Math.floor(gaps.bottom));
  return {
    x,
    y,
    width: Math.max(1, canvas.width - x - right),
    height: Math.max(1, canvas.height - y - bottom),
  };
}

/**
 * Outline a growing window with stepped corners like its thumbnail's.
 *
 * @param gaps - Distance from each canvas edge in CSS pixels.
 * @param step - Corner step in CSS pixels. Use 0 for square corners.
 * @param ceiling - Distance from a canvas top that this window stays below, in CSS pixels.
 * @returns CSS `clip-path` value.
 */
export function notchedWindow(
  gaps: ReturnType<typeof windowGaps>,
  step: number,
  ceiling = 0,
) {
  const left = (n: number) => `${gaps.left + n * step}px`;
  const right = (n: number) =>
    `calc(100% - ${gaps.right + n * step}px)`;
  const top = (n: number) =>
    `${Math.max(gaps.top + n * step, ceiling)}px`;
  const bottom = (n: number) =>
    `max(${ceiling}px,100% - ${gaps.bottom + n * step}px)`;
  const stairs = [
    [0, 2],
    [1, 2],
    [1, 1],
    [2, 1],
    [2, 0],
  ] as const;
  const down = stairs.toReversed();
  return `polygon(${[
    ...stairs.map(([i, j]) => `${left(i)} ${top(j)}`),
    ...down.map(([i, j]) => `${right(i)} ${top(j)}`),
    ...stairs.map(([i, j]) => `${right(i)} ${bottom(j)}`),
    ...down.map(([i, j]) => `${left(i)} ${bottom(j)}`),
  ].join(", ")})`;
}
