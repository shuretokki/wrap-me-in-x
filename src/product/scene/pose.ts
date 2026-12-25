/** Width of a page for a height of one. */
export const PAGE_RATIO = 560 / 720;
/** Way from one page to its neighbour. */
export const PAGE_STEP = PAGE_RATIO + 0.1;

const STRIP_HEIGHT = 0.68;
const STRIP_WIDTH = 0.86;
const UNROLL_START = 0.35;
const UNROLL_LENGTH = 0.95;
const ROLL_UP_LENGTH = 1.05;
const NARROW_ASPECT = 0.94;

/** How a scene stands at one moment. */
export interface Pose {
  /** 0 is a ring, and 1 is a flat strip. */
  flat: number;
  /** Whether our strip becomes a closing ring next. */
  late: boolean;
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
  const late = y > (1 + last) / 2;
  const step = inside
    ? Math.min(steps - 1, Math.floor(((y - 1) / (last - 1)) * steps))
    : -1;
  if (calm) {
    const flat = inside ? 1 : 0;
    return { flat, late, title: y < 1 ? 1 : 0, step };
  }
  const closing = ease((y - last) / 0.9);
  return {
    flat: ease((y - UNROLL_START) / UNROLL_LENGTH) * (1 - closing),
    late,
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
  /** Height of our name above a screen's middle. */
  name: number;
}

interface Shape {
  pages: number;
  /** How strongly a camera narrows with distance. */
  focal: number;
  tilt: number; // rad
  roll: number; // rad
  /** Width of a ring as a share of a screen's width and height. */
  wide: number;
  tall: number;
  /** Middle of a ring as a share of a screen, from its middle. */
  x: number;
  y: number;
  /** Whether our name stands inside, and moves this ring with it. */
  named: boolean;
}

interface Shapes {
  opening: Shape;
  closing: Shape;
}

// both numbers of pages fit our samples, so no page changes between.
const landscape: Shapes = {
  opening: {
    pages: 24,
    focal: 4,
    tilt: 0.3,
    roll: -0.05,
    wide: 0.78,
    tall: 1.38,
    x: 0,
    y: -0.01,
    named: true,
  },
  closing: {
    pages: 16,
    focal: 2.2,
    tilt: 0.4,
    roll: -0.2,
    wide: 0.62,
    tall: 0.92,
    x: 0.185,
    y: 0.187,
    named: false,
  },
};
const portrait: Shapes = {
  opening: {
    pages: 10,
    focal: 2.6,
    tilt: 0.66,
    roll: -0.1,
    wide: 0.92,
    tall: 1,
    x: 0,
    y: -0.01,
    named: true,
  },
  closing: {
    pages: 10,
    focal: 2.6,
    tilt: 0.62,
    roll: -0.3,
    wide: 1,
    tall: 1,
    x: 0,
    y: 0.17,
    named: false,
  },
};

/**
 * Choose a ring that suits a screen and a stage.
 *
 * @param screen - Shape of a screen.
 * @param late - Whether our strip becomes a closing ring next.
 * @returns Pages, angles and sizes of our ring.
 */
export function shapeOf(
  screen: { width: number; height: number },
  late: boolean,
) {
  const narrow = screen.width / screen.height < NARROW_ASPECT;
  const { opening, closing } = narrow ? portrait : landscape;
  return late ? closing : opening;
}

/**
 * Place our ring and a camera for one screen.
 *
 * @param pose - Current pose.
 * @param screen - Size of a screen, with room for a headline and a name.
 * @returns Sizes, distances and angles that our shaders read.
 */
export function viewOf(pose: Pose, screen: Screen) {
  const { width, height, top } = screen;
  const { pages, focal, ...shape } = shapeOf(screen, pose.late);
  const bend = (pages * PAGE_STEP) / (2 * Math.PI);
  const wide = Math.min(width * shape.wide, height * shape.tall);
  // one CSS pixel in our scene, at a distance of our ring's middle.
  const unit = (2 * bend) / wide;
  const away = (scale: number) => (scale * focal * height) / 2;
  const tall = Math.min(
    height * STRIP_HEIGHT,
    (width * STRIP_WIDTH) / PAGE_RATIO,
  );
  const open = 1 - pose.flat;
  const up = shape.y * height + (shape.named ? screen.name : 0);
  return {
    pages,
    focal,
    bend,
    unit,
    name: screen.name * unit,
    distance: mix(away(unit), bend + away(1 / tall), pose.flat),
    tilt: shape.tilt * open,
    roll: shape.roll * open,
    x: shape.x * width * unit * open,
    y: mix(up * unit, (height / 2 - top - tall / 2) / tall, pose.flat),
  };
}

/**
 * Measure how far a page sits from our front, shortest way round.
 *
 * @param idx - Position of a page on our ring.
 * @param at - Turn of our ring in pages.
 * @param pages - Number of pages on our ring.
 * @returns Way along our ring. Negative values lie to its left.
 */
export function arcOf(idx: number, at: number, pages: number) {
  const half = pages / 2;
  const turn = (idx + at + half) % pages;
  const wrapped = turn < 0 ? turn + pages : turn;
  return (wrapped - half) * PAGE_STEP;
}
