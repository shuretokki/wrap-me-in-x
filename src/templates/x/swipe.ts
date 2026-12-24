import type { Attachment } from "svelte/attachments";

const SWIPE_PX = 48;

/**
 * Notice sideways swipes of one finger.
 *
 * @param onswipe - Runs with 1 for a swipe to a next picture, or -1
 * for one back.
 * @returns Attachment for an element that does not scroll sideways.
 */
export const swipeSideways =
  (onswipe: (by: number) => void): Attachment<HTMLElement> =>
  (el) => {
    let start: PointerEvent | undefined;
    const events = new AbortController();
    const opt = { signal: events.signal };
    el.addEventListener(
      "pointerdown",
      (e) => {
        const finger = e.isPrimary && e.pointerType === "touch";
        start = finger ? e : undefined;
      },
      opt,
    );
    el.addEventListener(
      "pointercancel",
      () => {
        start = undefined;
      },
      opt,
    );
    el.addEventListener(
      "pointerup",
      (e) => {
        if (start === undefined || !e.isPrimary) {
          return;
        }
        const x = e.clientX - start.clientX;
        const y = e.clientY - start.clientY;
        start = undefined;
        if (Math.abs(x) > Math.max(SWIPE_PX, Math.abs(y))) {
          onswipe(x < 0 ? 1 : -1);
        }
      },
      opt,
    );
    return () => events.abort();
  };
