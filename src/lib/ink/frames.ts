import { calm } from "../motion";

export const MAX_FRAME_STEP_MS = 50;
const MIN_FRAME_GAP_MS = 12;
const LATE_FRAME_MS = 100;
const LATE_FRAME_LIMIT = 3;
const FIRST_REST_MS = 2000;
const SEEN_MARGIN_SHARE = 0.25;
const SHOWN_SHARE = 0.3;
const STEADY_RUN_MS = 10_000;

const loops = new Map<
  HTMLCanvasElement,
  { wake: () => void; draw: () => void }
>();
let solo: HTMLCanvasElement | undefined;

/**
 * Keep every other canvas still while one canvas covers them.
 *
 * Without a canvas, all others draw at once and continue.
 *
 * @param element - Canvas that keeps moving. Leave it out to end this.
 */
export function soloCanvas(element?: HTMLCanvasElement) {
  if (solo === element) {
    return;
  }
  solo = element;
  if (element === undefined) {
    for (const loop of loops.values()) {
      loop.draw();
      loop.wake();
    }
  }
}

export interface CanvasFrame {
  /** Time since a previous frame, or 0 while paused. */
  elapsed: number; // ms
  paused: boolean;
  /** Whether this pause comes from a slow device and ends by itself. */
  resting: boolean;
  /** Whether enough of a canvas has been in view at least once. */
  shown: boolean;
}

/**
 * Run a paint loop only while a canvas is visible.
 *
 * When movement is paused, each change can request one frame. A device that
 * falls behind gets this same still picture, then another try after a rest.
 * Rests double until this canvas keeps up for a while.
 *
 * @param element - Canvas to watch.
 * @param paint - Function that draws a frame given elapsed milliseconds and pause state. Return true to request another frame.
 * @param release - Free drawing resources when a canvas leaves view.
 * @returns `wake` to request a frame, `draw` to paint one now without requesting more, and `destroy` to stop watching.
 */
export function scheduleCanvasFrames(
  element: HTMLCanvasElement,
  paint: (frame: CanvasFrame) => boolean,
  release: () => void,
) {
  const rect = element.getBoundingClientRect();
  const { clientWidth: w, clientHeight: h } =
    document.documentElement;
  // use viewport width for vertical percentage margins. See
  // https://www.w3.org/TR/intersection-observer/#intersectionobserver-root-intersection-rectangle
  const pad = w * SEEN_MARGIN_SHARE; // px
  let seen =
    rect.right > 0 &&
    rect.left < w &&
    rect.bottom > -pad &&
    rect.top < h + pad;
  let shown = false;
  let paused = true;
  let raf = 0;
  let last: number | undefined;
  let late = 0;
  let rest = FIRST_REST_MS;
  let resumed = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;
  const still = () =>
    !seen ||
    document.hidden ||
    (solo !== undefined && solo !== element);
  const wake = () => {
    if (still() || raf !== 0) {
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  function step(now: number) {
    const gap = last === undefined ? 0 : now - last;
    last = now;
    if (late < LATE_FRAME_LIMIT) {
      late = gap > LATE_FRAME_MS ? late + 1 : 0;
      if (late === LATE_FRAME_LIMIT) {
        rest =
          now - resumed > STEADY_RUN_MS
            ? FIRST_REST_MS
            : rest * 2;
        retry = setTimeout(sync, rest);
      }
    }
    const held = paused || late === LATE_FRAME_LIMIT;
    const dt = held
      ? 0
      : Math.min(MAX_FRAME_STEP_MS, Math.max(0, gap));
    const resting = held && !paused;
    return (
      paint({ elapsed: dt, paused: held, resting, shown }) &&
      !held
    );
  }
  function tick(now: number) {
    raf = 0;
    const early =
      last !== undefined && now - last < MIN_FRAME_GAP_MS;
    if (!still() && (early || step(now))) {
      wake();
    }
  }
  const draw = () => {
    if (still()) {
      return;
    }
    cancelAnimationFrame(raf);
    raf = 0;
    step(performance.now());
  };
  function sync() {
    clearTimeout(retry);
    cancelAnimationFrame(raf);
    raf = 0;
    resumed = performance.now();
    last = undefined;
    late = 0;
    if (!seen || document.hidden) {
      release();
    } else {
      wake();
    }
  }
  const near = new IntersectionObserver(
    (hits) => {
      const hit = hits.at(-1);
      if (hit === undefined) {
        return;
      }
      const { isIntersecting: visible } = hit;
      if (seen !== visible) {
        seen = visible;
        sync();
      }
    },
    { rootMargin: `${SEEN_MARGIN_SHARE * 100}% 0px` },
  );
  const view = new IntersectionObserver(
    (hits) => {
      if (
        hits.some((hit) => hit.intersectionRatio >= SHOWN_SHARE)
      ) {
        shown = true;
        view.disconnect();
        wake();
      }
    },
    { threshold: SHOWN_SHARE },
  );
  const size = new ResizeObserver(wake);
  loops.set(element, { wake, draw });
  near.observe(element);
  view.observe(element);
  size.observe(element);
  document.addEventListener("visibilitychange", sync);
  const off = calm.subscribe((val) => {
    paused = val;
    sync();
  });
  return {
    wake,
    draw,
    destroy: () => {
      loops.delete(element);
      off();
      near.disconnect();
      view.disconnect();
      size.disconnect();
      document.removeEventListener("visibilitychange", sync);
      clearTimeout(retry);
      cancelAnimationFrame(raf);
      release();
      if (solo === element) {
        soloCanvas();
      }
    },
  };
}
