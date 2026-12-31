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

const touchMagnetRangePx = 48;
const wheelMagnetRangePx = 96;

/**
 * Snap to a nearby profile checkpoint after wheel or touch scrolling.
 *
 * @param dock - Noninteractive marker at a completed scroll transition.
 * @returns Function that removes this dock's listeners.
 */
export function magnetScroll(dock: HTMLElement) {
  const controller = new AbortController();
  const options = { passive: true, signal: controller.signal };
  let range = 0;
  const clear = () => {
    range = 0;
  };
  for (const event of [
    "pointerdown",
    "keydown",
    "focusin",
    "touchcancel",
  ]) {
    window.addEventListener(event, clear, options);
  }
  window.addEventListener(
    "touchstart",
    () => {
      range = touchMagnetRangePx;
    },
    options,
  );
  window.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey) {
        clear();
      } else if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        range = wheelMagnetRangePx;
      }
    },
    options,
  );
  window.addEventListener(
    "scrollend",
    () => {
      if (range === 0 || lenis?.isScrolling === "smooth") {
        return;
      }
      const threshold = range;
      clear();
      const now = window.scrollY;
      const gap = dock.getBoundingClientRect().top;
      const top = now < Math.abs(gap) ? 0 : Math.ceil(now + gap);
      if (now === top || Math.abs(now - top) > threshold) {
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
