import { animate as play } from "motion";
import { get, readonly, writable } from "svelte/store";
import {
  readPreference,
  writePreference,
} from "../boundary/preferences";

const preference = writable(true);
export const calm = readonly(preference);
const active = new Set<ReturnType<typeof play>>();
let choice: boolean | undefined;

function setPaused(paused: boolean) {
  preference.set(paused);
  if (paused) {
    for (const run of active) {
      run.complete();
    }
  }
}

/**
 * Apply site and visitor preferences for movement.
 *
 * Call once in a browser. Movement stays paused before this call.
 *
 * @param startsPaused - Whether movement starts paused by default.
 * @returns Function that removes this preference listener.
 */
export function watchMovementPreference(startsPaused: boolean) {
  const stored = readPreference("movement");
  choice =
    stored === "paused"
      ? true
      : stored === "playing"
        ? false
        : undefined;
  const system = matchMedia("(prefers-reduced-motion: reduce)");
  const sync = () =>
    setPaused(choice ?? (system.matches || startsPaused));
  sync();
  system.addEventListener("change", sync);
  return () => system.removeEventListener("change", sync);
}

/**
 * Pause or resume all movement and store this choice.
 *
 * Pausing completes every running animation at once.
 */
export function toggleMovement() {
  choice = !get(calm);
  setPaused(choice);
  writePreference("movement", choice ? "paused" : "playing");
}

type Pace = "base" | "shrink" | "grow";
type Ease = "settle" | "travel";

function readTiming(pace: Pace, ease: Ease) {
  const css = getComputedStyle(document.documentElement);
  const [x1 = 0, y1 = 0, x2 = 1, y2 = 1] =
    css
      .getPropertyValue(`--ease-${ease}`)
      .match(/[\d.]+/g)
      ?.map(Number) ?? [];
  const time = css.getPropertyValue(`--motion-${pace}`).trim();
  const unit = time.endsWith("ms") ? 1000 : 1;
  return {
    duration: Number.parseFloat(time) / unit,
    ease: [x1, y1, x2, y2] as const,
  };
}

function track(run: ReturnType<typeof play>) {
  active.add(run);
  void run.then(() => {
    active.delete(run);
  });
}

/**
 * Animate one element, unless movement is paused.
 *
 * @param element - Element to animate.
 * @param frames - First and last transform.
 * @returns Controls for this animation, or undefined while movement is paused.
 */
export function animate(
  element: HTMLElement,
  frames: { transform: Array<string> },
) {
  if (get(calm)) {
    return undefined;
  }
  const run = play(element, frames, readTiming("base", "settle"));
  track(run);
  return {
    finished: run,
    cancel: () => {
      active.delete(run);
      run.cancel();
      element.style.transform = "";
    },
  };
}

/**
 * Drive a number from one value to another, frame by frame.
 *
 * While movement is paused, `update` receives only a last value, at once.
 *
 * @param range - First and last values.
 * @param pace - Motion token that sets its length.
 * @param update - Function that draws each value.
 * @returns Promise for a finished animation, and `stop` to leave it at its latest value.
 */
export function animateValue(
  range: [number, number],
  pace: Pace,
  update: (value: number) => void,
) {
  const [from, to] = range;
  if (get(calm)) {
    update(to);
    return { finished: Promise.resolve(), stop: () => {} };
  }
  update(from);
  const run = play(from, to, {
    ...readTiming(pace, "travel"),
    onUpdate: update,
  });
  track(run);
  return {
    finished: run.then(() => {
      update(to);
    }),
    stop: () => {
      active.delete(run);
      run.stop();
    },
  };
}
