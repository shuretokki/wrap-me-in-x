import { get } from "svelte/store";
import { calm, playTogether } from "#lib/motion.ts";

const LETTER_DELAY_MS = 24;
const RIPPLE_DELAY_MS = 55;
const RIPPLE_PAUSE_MS = 5000;

const findLetters = (el: HTMLElement) =>
  Array.from(el.querySelectorAll<HTMLElement>(".roll > span"));

/**
 * Identify clicks that can activate a control in place.
 *
 * @param event - Mouse event from a control.
 * @returns True for a primary-button click without modifier keys.
 */
export function plainClick(event: MouseEvent) {
  return !(
    event.button !== 0 ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  );
}

/**
 * Roll a link's or button's letters on each visit of a pointer.
 *
 * A new visit hurries a running roll, then plays its own. After a tap,
 * `data-playing` lets styles finish a movement that a finger cut short.
 *
 * @param el - Link or button with rolling letters.
 * @returns Function that stops listening.
 */
export function playOnEnter(el: HTMLElement) {
  let run: ReturnType<typeof playTogether> | undefined;
  let again = false;
  const stop = () => {
    run?.clear();
    run = undefined;
    el.removeAttribute("data-playing");
  };
  const start = () => {
    const mine = playTogether(
      findLetters(el).map((element, idx) => ({
        element,
        frames: [
          { transform: "none" },
          { transform: "translateY(-100%)" },
        ],
        delay: idx * LETTER_DELAY_MS,
      })),
      "roll",
    );
    run = mine;
    void mine.finished.then(() => {
      if (run !== mine) {
        return;
      }
      stop();
      if (again) {
        again = false;
        start();
      }
    });
  };
  const enter = (e: PointerEvent) => {
    if (get(calm)) {
      return;
    }
    el.toggleAttribute("data-playing", e.pointerType !== "mouse");
    if (run === undefined) {
      start();
      return;
    }
    again = true;
    run.hurry();
  };
  el.addEventListener("pointerenter", enter);
  const off = calm.subscribe((paused) => {
    if (paused) {
      again = false;
      stop();
    }
  });
  return () => {
    off();
    again = false;
    stop();
    el.removeEventListener("pointerenter", enter);
  };
}

/**
 * Let letters hop one after another while nobody uses their button.
 *
 * Nothing runs off screen, during a roll or while movement is paused.
 * A pointer or leaving our screen ends a running ripple.
 *
 * @param el - Link or button with rolling letters.
 * @returns Function that ends this.
 */
export function rippleWhileIdle(el: HTMLElement) {
  let shown = false;
  let run: ReturnType<typeof playTogether> | undefined;
  const stop = () => run?.clear();
  const watch = new IntersectionObserver((entries) => {
    shown = entries.at(-1)?.isIntersecting === true;
    if (!shown) {
      stop();
    }
  });
  watch.observe(el);
  const ripple = () => {
    const letters = findLetters(el);
    const busy = letters.some(
      (letter) => letter.getAnimations().length > 0,
    );
    if (get(calm) || !shown || document.hidden || busy) {
      return;
    }
    const mine = playTogether(
      letters.map((element, idx) => ({
        element,
        frames: [
          { transform: "none" },
          { transform: "translateY(-15%)" },
          { transform: "none" },
        ],
        delay: idx * RIPPLE_DELAY_MS,
      })),
      "roll",
    );
    run = mine;
    void mine.finished.then(mine.clear);
  };
  el.addEventListener("pointerenter", stop);
  const timer = setInterval(ripple, RIPPLE_PAUSE_MS);
  return () => {
    clearInterval(timer);
    watch.disconnect();
    el.removeEventListener("pointerenter", stop);
    stop();
  };
}
