/** Width of a page for a height of one. */
export const PAGE_RATIO = 560 / 720;
/** Pages on our ring. */
export const RING_PAGES = 16;
/** Way from one page to its neighbour along our ring. */
export const PAGE_STEP = PAGE_RATIO + 0.1;
export const RING_RADIUS = (RING_PAGES * PAGE_STEP) / (2 * Math.PI);

/** How strongly our camera narrows with distance. */
export const FOCAL = 2.2;
const STRIP_HEIGHT = 0.68;
const STRIP_WIDTH = 0.86;
const UNROLL_START = 0.35;
const UNROLL_LENGTH = 0.95;
const ROLL_UP_LENGTH = 1.05;
const NARROW_ASPECT = 0.94;
const SQUARE_ASPECT = 1.4;

/** How a scene stands at one moment. */
export interface Pose {
  /** 0 is a ring, and 1 is a flat strip. */
  flat: number;
  /** 0 before a page ends, and 1 at its end. */
  closing: number;
  /** How strongly our name shows. */
  title: number;
  /** Headline beside a flat strip, or -1 for none. */
  step: number;
}

/** What a visitor scrolls through. */
interface Course {
  /** Last scroll position in screens. */
  end: number;
  /** Number of headlines beside a flat strip. */
  steps: number;
  /** Whether to skip every stage between ring and strip. */
  calm: boolean;
}

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Slow a movement down at both ends.
 *
 * @param t - Progress. Values outside 0 to 1 count as its nearest end.
 * @returns Eased progress from 0 to 1.
 */
export function ease(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

/**
 * Tell how our scene stands for a scroll position.
 *
 * @param y - Scroll position in screens.
 * @param course - Length and stages of a whole page.
 * @returns Pose for this position.
 */
export function poseAt(y: number, course: Course): Pose {
  const { end, steps, calm } = course;
  const last = end - ROLL_UP_LENGTH;
  const inside = y >= 1 && y <= last;
  const step = inside
    ? Math.min(steps - 1, Math.floor(((y - 1) / (last - 1)) * steps))
    : -1;
  if (calm) {
    const flat = inside ? 1 : 0;
    const closing = y > last ? 1 : 0;
    return { flat, closing, title: y < 1 ? 1 : 0, step };
  }
  const closing = ease((y - last) / 0.9);
  return {
    flat: ease((y - UNROLL_START) / UNROLL_LENGTH) * (1 - closing),
    closing: ease(y - end + 1),
    title: 1 - ease((y - 0.25) / 0.45),
    step,
  };
}

/** Shape of a screen, in CSS pixels. */
interface Screen {
  width: number;
  height: number;
  /** Where a flat strip starts, below its headline. */
  top: number;
}

function stripOf({ width, height, top }: Screen) {
  const tall = Math.min(
    height * STRIP_HEIGHT,
    (width * STRIP_WIDTH) / PAGE_RATIO,
  );
  const depth = (FOCAL * height) / (2 * tall);
  const middle = 1 - (2 * top + tall) / height;
  return { distance: RING_RADIUS + depth, y: (middle * depth) / FOCAL };
}

/**
 * Place a camera and our ring for one screen shape.
 *
 * @param pose - Current pose.
 * @param screen - Shape of a screen and room for a headline.
 * @returns Camera distance, both angles in radians and an offset.
 */
export function viewOf(pose: Pose, screen: Screen) {
  const { flat, closing } = pose;
  const aspect = screen.width / screen.height;
  const narrow = aspect < NARROW_ASPECT;
  const near = aspect < SQUARE_ASPECT ? 6.6 : 5.35;
  const ring = narrow
    ? { distance: 9.6, tilt: 0.62, roll: -0.36, y: -0.1 }
    : { distance: near, tilt: 0.4, roll: -0.2, y: -0.14 };
  const lift = narrow ? 1.5 : 1.05;
  const side = narrow ? 0 : 1.6;
  const strip = stripOf(screen);
  return {
    distance: mix(ring.distance, strip.distance, flat),
    tilt: ring.tilt * (1 - flat),
    roll: ring.roll * (1 - flat),
    x: closing * side * (1 - flat),
    y: mix(ring.y + closing * lift, strip.y, flat),
  };
}

/**
 * Measure how far a page sits from our front, shortest way round.
 *
 * @param idx - Position of a page on our ring.
 * @param at - Turn of our ring in pages.
 * @returns Way along our ring. Negative values lie to its left.
 */
export function arcOf(idx: number, at: number) {
  const half = RING_PAGES / 2;
  const turn = (idx + at + half) % RING_PAGES;
  const wrapped = turn < 0 ? turn + RING_PAGES : turn;
  return (wrapped - half) * PAGE_STEP;
}
