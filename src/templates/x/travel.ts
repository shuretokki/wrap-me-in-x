import { matchTitle } from "../../lib/ink/caption";
import { windowShift } from "../../lib/ink/zoom";
import type { Move } from "../../lib/motion";

const SHOW_SHARE = 0.12;
const WORDS_SHARE = 0.7;

export interface Layers {
  outer: HTMLElement;
  middle: HTMLElement;
  inner: HTMLElement;
  heading: HTMLElement;
  about: HTMLElement;
}

interface Start {
  screen: { width: number; height: number };
  /** Visible part of a thumbnail. */
  box: Parameters<typeof windowShift>[1];
  /** Title on that thumbnail, if it has one. */
  title: HTMLElement | undefined;
}

/**
 * Measure which part of an element shows between two edges.
 *
 * @param el - Element to measure.
 * @param top - Upper edge in CSS pixels.
 * @param bottom - Lower edge in CSS pixels.
 * @returns Visible box, with no height if this element is outside.
 */
export function visibleBox(
  el: HTMLElement,
  top: number,
  bottom: number,
) {
  const box = el.getBoundingClientRect();
  const start = Math.min(Math.max(box.top, top), bottom);
  const end = Math.max(start, Math.min(box.bottom, bottom));
  return {
    left: box.left,
    top: start,
    width: box.width,
    height: end - start,
  };
}

/**
 * Plan how a viewer opens from a thumbnail.
 *
 * @param layers - Viewer elements at rest.
 * @param start - Where this viewer starts.
 * @returns Movement and opacity for each layer.
 */
export function planOpening(
  layers: Layers,
  start: Start,
): Array<Move> {
  const { screen, box, title } = start;
  const { outer, middle, inner, heading, about } = layers;
  const shift = windowShift(screen, box);
  const starts = [
    { element: outer, transform: shift.outer },
    { element: middle, transform: shift.middle },
    { element: inner, transform: shift.picture },
    {
      element: heading,
      transform:
        title === undefined ? "none" : matchTitle(heading, title),
    },
  ];
  const moves = starts.map(({ element, transform }) => ({
    element,
    frames: [{ transform }, { transform: "none" }],
  }));
  const shows = [outer, heading].map((element) => ({
    element,
    frames: [
      { opacity: 0 },
      { opacity: 1, offset: SHOW_SHARE },
      { opacity: 1 },
    ],
  }));
  const words = {
    element: about,
    frames: [
      { opacity: 0 },
      { opacity: 0, offset: WORDS_SHARE },
      { opacity: 1 },
    ],
  };
  return [...moves, ...shows, words];
}

/**
 * Turn an opening plan around, starting wherever each layer is.
 *
 * @param moves - Plan from `planOpening`.
 * @param about - Description layer, which leaves first.
 * @param early - Whether an opening was still running.
 * @returns Movement and opacity for each layer.
 */
export function planClosing(
  moves: Array<Move>,
  about: HTMLElement,
  early: boolean,
): Array<Move> {
  return moves.map(({ element, frames }) => {
    if (frames[0]?.["opacity"] === undefined) {
      return { element, frames: frames.slice(0, 1) };
    }
    if (early) {
      return { element, frames: [{ opacity: 0 }] };
    }
    const hold =
      element === about
        ? { opacity: 0, offset: 1 - WORDS_SHARE }
        : { opacity: 1, offset: 1 - SHOW_SHARE };
    return { element, frames: [hold, { opacity: 0 }] };
  });
}

/**
 * Measure elements as if none of them had moved.
 *
 * @param elements - Elements with a `transform` of their own.
 * @param measure - Function that reads their layout.
 * @returns Whatever `measure` returns. Each `transform` is back by then.
 */
export function measureAtRest<T>(
  elements: Array<HTMLElement>,
  measure: () => T,
) {
  const held = elements.map((el) => el.style.transform);
  for (const el of elements) {
    el.style.transform = "none";
  }
  const found = measure();
  for (const [i, el] of elements.entries()) {
    el.style.transform = held[i] ?? "";
  }
  return found;
}
