import { animate as play } from "motion";
import { get, readonly, writable } from "svelte/store";
import {
  readPreference,
  writePreference,
} from "../boundary/preferences";

const preference = writable(true);
export const calm = readonly(preference);
const active = new Set<{ complete: () => void }>();
let choice: boolean | undefined;

function setPaused(paused: boolean) {
  preference.set(paused);
  document.documentElement.toggleAttribute(
    "data-motion",
    !paused,
  );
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

const HURRY_RATE = 3;

type Pace = "base" | "shrink" | "grow" | "roll";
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

export interface Move {
  element: HTMLElement;
  /** Keyframes. A single one starts from wherever its element is. */
  frames: Array<Keyframe>;
  /** Wait before this element moves, in milliseconds. */
  delay?: number;
}

/**
 * Move several elements together on a graphics chip.
 *
 * Use only `transform` and `opacity`, which need no work on each frame.
 *
 * @param moves - Elements with their keyframes.
 * @param pace - Motion token that sets their length.
 * @returns `finished` once all end, `hurry` to end them soon, `hold` to stop each element where it is, and `clear` to return all to their own styles.
 */
export function playTogether(moves: Array<Move>, pace: Pace) {
  const { duration, ease } = readTiming(pace, "travel");
  const runs = moves.map(({ element, frames, delay = 0 }) =>
    element.animate(frames, {
      duration: duration * 1000,
      easing: `cubic-bezier(${ease.join(", ")})`,
      delay,
      fill: "both",
    }),
  );
  const all = {
    complete: () => {
      for (const run of runs) {
        run.finish();
      }
    },
  };
  active.add(all);
  const stop = () => {
    active.delete(all);
    for (const run of runs) {
      run.cancel();
    }
  };
  return {
    finished: Promise.allSettled(runs.map((run) => run.finished)),
    hurry: () => {
      for (const run of runs) {
        run.updatePlaybackRate(HURRY_RATE);
      }
    },
    hold: () => {
      for (const run of runs) {
        run.commitStyles();
      }
      stop();
    },
    clear: () => {
      stop();
      for (const { element } of moves) {
        element.style.transform = "";
        element.style.opacity = "";
      }
    },
  };
}
