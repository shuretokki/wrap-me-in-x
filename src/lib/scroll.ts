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
