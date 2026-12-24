import type { Attachment } from "svelte/attachments";

const SWIPE_PX = 48;

/**
 * Notice swipes of one finger.
 *
 * Swipes on parts that scroll by themselves do not count.
 *
 * @param onside - Runs with 1 for a swipe leftwards, or -1 for one
 * rightwards.
 * @param onrise - Runs with 1 for a swipe up, or -1 for one down.
 * @returns Attachment for an element that does not scroll.
 */
export const swipe =
  (
    onside: (by: number) => void,
    onrise: (by: number) => void,
  ): Attachment<HTMLElement> =>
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
        if (Math.max(Math.abs(x), Math.abs(y)) < SWIPE_PX) {
          return;
        }
        if (Math.abs(x) > Math.abs(y)) {
          onside(x < 0 ? 1 : -1);
        } else {
          onrise(y < 0 ? 1 : -1);
        }
      },
      opt,
    );
    return () => events.abort();
  };
