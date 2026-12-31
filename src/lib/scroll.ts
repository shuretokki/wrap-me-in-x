import type Lenis from "lenis";
import { get } from "svelte/store";
import { calm } from "./motion";

let lenis: Lenis | undefined;

function stop() {
  lenis?.destroy();
  lenis = undefined;
}

/**
 * Smooth wheel scrolling on devices with a mouse.
 *
 * Phones keep their own scrolling and download nothing extra.
 * Paused movement turns this off.
 *
 * @returns Function that ends smooth scrolling.
 */
export function smoothWheel() {
  const mouse = "(hover: hover) and (pointer: fine)";
  if (!matchMedia(mouse).matches) {
    return () => {};
  }
  let active = true;
  const off = calm.subscribe((paused) => {
    stop();
    if (paused) {
      return;
    }
    void import("lenis").then(({ default: Scroller }) => {
      if (active && !get(calm) && lenis === undefined) {
        lenis = new Scroller({
          autoRaf: true,
          prevent: (el) => el.closest("dialog") !== null,
        });
      }
    });
  });
  return () => {
    active = false;
    off();
    stop();
  };
}

const TOUCH_MAGNET_RANGE_PX = 48;
const WHEEL_MAGNET_RANGE_PX = 96;

/**
 * Settle a downward wheel or touch gesture at a nearby dock.
 *
 * @param dock - Noninteractive marker at a completed scroll transition.
 * @returns Function that removes this dock's listeners.
 */
export function magnetScroll(dock: HTMLElement) {
  const controller = new AbortController();
  const options = { passive: true, signal: controller.signal };
  let start: number | undefined;
  let bounds = { before: TOUCH_MAGNET_RANGE_PX, after: 0 };
  const clear = () => {
    start = undefined;
  };
  const begin = () => {
    start ??= window.scrollY;
  };
  window.addEventListener("pointerdown", clear, options);
  window.addEventListener("keydown", clear, options);
  window.addEventListener("focusin", clear, options);
  window.addEventListener(
    "touchstart",
    () => {
      bounds = { before: TOUCH_MAGNET_RANGE_PX, after: 0 };
      begin();
    },
    options,
  );
  window.addEventListener("touchcancel", clear, options);
  window.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || e.deltaY < 0) {
        clear();
      } else if (e.deltaY > Math.abs(e.deltaX)) {
        bounds = {
          before: WHEEL_MAGNET_RANGE_PX,
          after: WHEEL_MAGNET_RANGE_PX,
        };
        begin();
      }
    },
    options,
  );
  window.addEventListener(
    "scrollend",
    () => {
      if (start === undefined || lenis?.isScrolling === "smooth") {
        return;
      }
      const from = start;
      clear();
      const now = window.scrollY;
      const gap = dock.getBoundingClientRect().top;
      const top = Math.ceil(now + gap);
      if (
        now <= from ||
        from >= top ||
        now === top ||
        gap < -bounds.after ||
        gap > bounds.before
      ) {
        return;
      }

      if (lenis !== undefined) {
        lenis.scrollTo(top);
      } else {
        window.scrollTo({ top, behavior: "smooth" });
      }
    },
    options,
  );
  return () => controller.abort();
}

/** Return to a page's top, at once while movement is paused. */
export function scrollToTop() {
  if (lenis !== undefined) {
    lenis.scrollTo(0);
    return;
  }
  window.scrollTo({
    top: 0,
    behavior: get(calm) ? "instant" : "smooth",
  });
}

/**
 * Stop smooth scrolling where it is, or allow it again.
 *
 * @param held - Whether a page behind a dialog must stay still.
 */
export function holdScroll(held: boolean) {
  if (held) {
    lenis?.stop();
  } else {
    lenis?.start();
  }
}

/**
 * Move a page at once, even during smooth scrolling.
 *
 * @param distance - Distance down in CSS pixels.
 */
export function jumpBy(distance: number) {
  const top = window.scrollY + distance;
  if (lenis !== undefined) {
    lenis.scrollTo(top, { immediate: true, force: true });
    return;
  }
  window.scrollTo({ top, behavior: "instant" });
}
