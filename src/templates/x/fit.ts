import type { Attachment } from "svelte/attachments";

const CLOSE_SHARE = 0.005;

/**
 * Size one line of text to fill its parent's width.
 *
 * Styles give a close size until this has run.
 *
 * @param el - One line of text that is as wide as its letters.
 * @returns Function that stops watching.
 */
export const fillWidth: Attachment<HTMLElement> = (el) => {
  const box = el.parentElement;
  if (box === null) {
    return undefined;
  }
  let frame = 0;
  const measure = () => {
    const size = Number.parseFloat(getComputedStyle(el).fontSize);
    const wanted = (size * box.clientWidth) / el.offsetWidth;
    if (
      el.offsetWidth > 0 &&
      Math.abs(wanted - size) > size * CLOSE_SHARE
    ) {
      el.style.fontSize = `${wanted}px`;
    }
  };
  const fit = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(measure);
  };
  const width = new ResizeObserver(fit);
  width.observe(box);
  width.observe(el);
  document.fonts.addEventListener("loadingdone", fit);
  return () => {
    cancelAnimationFrame(frame);
    width.disconnect();
    document.fonts.removeEventListener("loadingdone", fit);
  };
};
