import { PAGE_STEP } from "./pose";

const FRICTION = 2.4;
const NUDGE_SPEED = 7;
const DRIFT_PAGES_PER_SEC = 0.18;
const NARROW_PX = 760;
const REACH = 6.5;
const NARROW_REACH = 3.4;
const STILL = 0.001;
const MIN_STEP_MS = 8;

/**
 * Turn a ring by dragging, by buttons and slowly by itself.
 *
 * @param el - Element that visitors drag.
 * @param wake - Called when a turn starts.
 * @returns Position in pages, and actions that change it.
 */
export function createTurn(el: HTMLElement, wake: () => void) {
  let at = 0;
  let speed = 0;
  let goal: number | undefined;
  let drag: { id: number; x: number; time: number } | undefined;
  let calm = false;
  let drifts = true;
  let locked = false;

  function down(e: PointerEvent) {
    if (drag === undefined && e.button === 0 && !locked) {
      drag = { id: e.pointerId, x: e.clientX, time: e.timeStamp };
      speed = 0;
      goal = undefined;
      el.setPointerCapture(e.pointerId);
    }
  }

  function move(e: PointerEvent) {
    if (drag?.id !== e.pointerId) {
      return;
    }
    const reach = innerWidth < NARROW_PX ? NARROW_REACH : REACH;
    const way = ((e.clientX - drag.x) / innerWidth / PAGE_STEP) * reach;
    const ms = Math.max(MIN_STEP_MS, e.timeStamp - drag.time);
    at += way;
    speed += ((way / ms) * 1000 - speed) * 0.4;
    drag = { id: e.pointerId, x: e.clientX, time: e.timeStamp };
    wake();
  }

  function up(e: PointerEvent) {
    if (drag?.id === e.pointerId) {
      drag = undefined;
      // a cancelled drag became a scroll, which must not throw our ring.
      speed = calm || e.type === "pointercancel" ? 0 : speed;
      wake();
    }
  }

  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);

  function glide(sec: number) {
    if (goal === undefined) {
      speed *= Math.exp(-sec * FRICTION);
      at += speed * sec;
      return Math.abs(speed) > STILL;
    }
    at += (goal - at) * (calm ? 1 : 1 - Math.exp(-sec * NUDGE_SPEED));
    if (Math.abs(goal - at) > STILL) {
      return true;
    }
    at = goal;
    goal = undefined;
    return false;
  }

  return {
    get at() {
      return at;
    },
    // a flat strip follows scrolling alone, or two ways would move it.
    lock(on: boolean) {
      if (on !== locked) {
        locked = on;
        speed = on ? 0 : speed;
        if (drag !== undefined && el.hasPointerCapture(drag.id)) {
          el.releasePointerCapture(drag.id);
        }
        drag = undefined;
      }
    },
    /**
     * Move on by one frame.
     *
     * @param sec - Time since our last frame.
     * @param free - 1 while our ring turns by itself, and 0 on a strip.
     * @returns Whether another frame will differ.
     */
    step(sec: number, free: number) {
      const drifting = drifts && !locked && free > 0;
      if (drag !== undefined) {
        return drifting;
      }
      const moving = glide(sec);
      if (drifting && goal === undefined) {
        at -= DRIFT_PAGES_PER_SEC * free * sec;
      }
      return moving || drifting;
    },
    nudge(pages: number) {
      speed = 0;
      goal = Math.round(goal ?? at) + pages;
      wake();
    },
    drift(on: boolean) {
      drifts = on;
      wake();
    },
    setCalm(on: boolean) {
      calm = on;
      speed = 0;
      wake();
    },
    destroy() {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    },
  };
}
