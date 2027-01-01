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

/**
 * Stop a gesture that crosses our profile transition at its pinned bar.
 *
 * @param dock - Marker at a completed scroll transition.
 * @returns Function that removes this checkpoint's listeners.
 */
export function magnetScroll(dock: HTMLElement) {
  const controller = new AbortController();
  const options = { passive: true, signal: controller.signal };
  let start: number | undefined;
  window.addEventListener(
    "keydown",
    () => {
      start = undefined;
    },
    options,
  );
  window.addEventListener(
    "pointerdown",
    (e) => {
      start = e.pointerType === "touch" ? window.scrollY : undefined;
    },
    options,
  );
  window.addEventListener(
    "wheel",
    (e) => {
      if (!e.ctrlKey && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        start ??= window.scrollY;
      }
    },
    options,
  );
  const settle = () => {
    if (start === undefined || lenis?.isScrolling === "smooth") {
      return;
    }
    const from = Math.round(start);
    start = undefined;
    const now = window.scrollY;
    const dockTop = Math.round(now + dock.getBoundingClientRect().top);
    if (now < dockTop || from < dockTop) {
      const top = from > dockTop || now >= dockTop / 2 ? dockTop : 0;
      window.scrollTo({ top, behavior: "smooth" });
    }
  };
  window.addEventListener("scrollend", settle, options);
  window.addEventListener("touchend", settle, options);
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
