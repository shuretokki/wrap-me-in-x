import type { Attachment } from "svelte/attachments";
import { get, readable } from "svelte/store";
import type { Readable } from "svelte/store";
import { calm } from "../motion";
import { planSweep, startSweep } from "./entrance";
import {
  MAX_FRAME_STEP_MS,
  scheduleCanvasFrames,
  soloCanvas,
} from "./frames";
import type { CanvasFrame } from "./frames";
import { inkPress, takePlate } from "./plates";
import { placePicture, visibleArea } from "./zoom";
import type { Zoom } from "./zoom";

const COLOR_SWITCH_MS = 450;
const INK_PITCH_PX = 2;
const LAMP_EASING_MS = 110;

type RGB = [number, number, number];
interface InkPictureOptions {
  /** Whether a click switches between ink and full color. */
  colorToggle: boolean;
  /** Whether dark tones print as ink on dark paper too. */
  darkInk?: boolean;
  /** Runs when this device cannot draw ink. */
  onUnavailable: () => void;
  /** Runs once, after a first frame shows. */
  onPrint?: (() => void) | undefined;
  /** Growth from a thumbnail. A growing picture skips its light sweep and keeps all others still. */
  zoom?: Readable<Zoom | undefined> | undefined;
}

/**
 * Read ink and paper colors from an element's computed CSS.
 *
 * @param element - Element whose text color is ink and background color is paper.
 * @returns sRGB colors with components from 0 to 1, and a flag for dark paper.
 */
export function readInkPalette(element: HTMLElement) {
  const buf = document.createElement("canvas");
  buf.width = buf.height = 1;
  const ctx = buf.getContext("2d", {
    willReadFrequently: true,
  });
  const css = getComputedStyle(element);
  const rgb = (val: string): RGB => {
    if (ctx === null) {
      return [0, 0, 0];
    }
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = val;
    ctx.fillRect(0, 0, 1, 1);
    const { data: px } = ctx.getImageData(0, 0, 1, 1);
    return [
      (px[0] ?? 0) / 255,
      (px[1] ?? 0) / 255,
      (px[2] ?? 0) / 255,
    ];
  };
  const paper = rgb(css.backgroundColor);
  return {
    ink: rgb(css.color),
    paper,
    dark: paper[0] + paper[1] + paper[2] < 1.5,
  };
}

/**
 * Report new colors whenever a page or system theme changes.
 *
 * @param element - Element to read colors from.
 * @param update - Function that receives colors after each change.
 * @returns Function that stops watching.
 */
export function watchInkPalette(
  element: HTMLElement,
  update: (colors: ReturnType<typeof readInkPalette>) => void,
) {
  const theme = matchMedia("(prefers-color-scheme: dark)");
  const sync = () => update(readInkPalette(element));
  const attrs = new MutationObserver(sync);
  attrs.observe(document.documentElement, {
    attributeFilter: ["data-theme"],
  });
  theme.addEventListener("change", sync);
  return () => {
    attrs.disconnect();
    theme.removeEventListener("change", sync);
  };
}

let clock = 0; // sec, shared to keep one shimmer across canvases
let ticked = 0; // ms

function advanceClock() {
  const now = Number(document.timeline.currentTime);
  clock += Math.min(MAX_FRAME_STEP_MS, now - ticked) / 1000;
  ticked = now;
}

/**
 * Print an image as pixel ink on an overlay canvas.
 *
 * Put an `img` element and canvas in one parent.
 *
 * @param options - Click behavior, notifications and growth.
 * @returns Canvas attachment. Attachment setup returns undefined if required elements or a 2D context are absent.
 */
export function inkPicture(
  options: InkPictureOptions,
): Attachment<HTMLCanvasElement> {
  const {
    colorToggle,
    darkInk = false,
    onUnavailable,
    onPrint,
    zoom = readable(),
  } = options;
  return (el) => {
    const box = el.parentElement;
    const img = box?.querySelector("img") ?? null;
    const ctx = el.getContext("2d");
    if (box === null || img === null || ctx === null) {
      return undefined;
    }
    const press = inkPress();
    let plate: ReturnType<typeof takePlate> | undefined;
    let failed = false;
    let colors = readInkPalette(el);
    let shot = get(zoom);
    const growing = shot?.progress === 0;
    let age = COLOR_SWITCH_MS; // ms
    let entered: number | undefined; // ms
    const sweepLight = planSweep();
    let full = false;
    let spot = { x: 0, y: 0 };
    let aim: { x: number; y: number } | undefined;
    const lamp = { x: 0, y: 0, strength: 0 };
    const release = () => {
      plate?.release();
      plate = undefined;
    };
    const mount = () => {
      const state = press?.state() ?? "failed";
      if (state === "failed" && !failed) {
        failed = true;
        el.toggleAttribute("data-printed", false);
        onUnavailable();
      }
      if (press === null || state !== "ready") {
        return undefined;
      }
      plate ??= takePlate(press, img);
      plate.load();
      return press;
    };
    const advanceSweep = ({
      elapsed,
      paused,
      resting,
      shown,
    }: CanvasFrame) => {
      if (resting) {
        return;
      }
      if (entered !== undefined) {
        entered = paused ? Infinity : entered + elapsed;
        return;
      }
      const skip = growing || (paused && get(calm));
      if (skip || (shown && !paused)) {
        entered = startSweep(img.src, skip) ? 0 : Infinity;
      }
    };
    const advance = ({ elapsed, paused }: CanvasFrame) => {
      age = paused
        ? COLOR_SWITCH_MS
        : Math.min(COLOR_SWITCH_MS, age + elapsed);
      if (!paused) {
        advanceClock();
      }
      const k = 1 - Math.exp(-elapsed / LAMP_EASING_MS);
      const to = aim ?? lamp;
      lamp.x += (to.x - lamp.x) * k;
      lamp.y += (to.y - lamp.y) * k;
      lamp.strength +=
        (Number(aim !== undefined) - lamp.strength) * k;
      return 1 - (1 - age / COLOR_SWITCH_MS) ** 3;
    };
    const light = ({ paused, resting }: CanvasFrame) => {
      const sweep = sweepLight(entered ?? Infinity);
      if (paused && !resting) {
        return { ...sweep, strength: 0 };
      }
      const strength = Math.max(sweep.strength, lamp.strength);
      const share =
        strength === 0
          ? 0
          : lamp.strength / (sweep.strength + lamp.strength);
      return {
        x: sweep.x + (lamp.x - sweep.x) * share,
        y: sweep.y + (lamp.y - sweep.y) * share,
        strength,
        shimmer: sweep.shimmer,
      };
    };
    const render = (frame: CanvasFrame) => {
      const { clientWidth: w, clientHeight: h } = el;
      const loaded = img.complete && img.naturalWidth > 0;
      if (!loaded || w * h === 0) {
        return false;
      }
      const gl = mount();
      if (gl === undefined) {
        return false;
      }
      advanceSweep(frame);
      const sweep = advance(frame);
      const { crop, shift, grid } = placePicture(
        { width: w, height: h },
        { width: img.naturalWidth, height: img.naturalHeight },
        shot,
      );
      const wipe =
        (full ? 1 - sweep : sweep) * (Math.hypot(w, h) + 90);
      gl.setVec2Uniform("uSize", w, h);
      gl.setVec2Uniform("uCrop", crop.x, crop.y);
      gl.setVec2Uniform("uShift", shift.x, shift.y);
      gl.setVec2Uniform("uSpot", spot.x * w, spot.y * h);
      const { x, y, strength, shimmer } = light(frame);
      gl.setVec2Uniform("uMouse", x * w, y * h);
      gl.setVec2Uniform("uGrid", grid.x, grid.y);
      gl.setVec3Uniform("uInk", colors.ink);
      gl.setVec3Uniform("uPaper", colors.paper);
      gl.setFloatUniform("uPitch", INK_PITCH_PX);
      gl.setFloatUniform("uWipe", wipe);
      gl.setFloatUniform(
        "uDark",
        Number(colors.dark && !darkInk),
      );
      gl.setFloatUniform("uHover", strength);
      gl.setFloatUniform("uTime", clock);
      gl.setFloatUniform("uShimmer", shimmer);
      const size = { width: w, height: h };
      gl.print(ctx, size, visibleArea(size, shot));
      if (!el.hasAttribute("data-printed")) {
        el.toggleAttribute("data-printed", true);
        onPrint?.();
      }
      return !full || age < COLOR_SWITCH_MS;
    };
    const loop = scheduleCanvasFrames(el, render, release);
    if (options.zoom !== undefined) {
      soloCanvas(el);
    }
    const stopPressWatch = press?.watch(loop.wake);
    const stopPaletteWatch = watchInkPalette(el, (val) => {
      colors = val;
      loop.draw();
      loop.wake();
    });
    const stopZoom = zoom.subscribe((val) => {
      shot = val;
      loop.draw();
      if (
        val === undefined ||
        val.progress === 0 ||
        val.progress === 1
      ) {
        loop.wake();
      }
    });
    const events = new AbortController();
    const opt = { signal: events.signal };
    const point = (e: MouseEvent) => {
      const r = box.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) / r.width,
        y: (e.clientY - r.top) / r.height,
      };
    };
    img.addEventListener(
      "load",
      () => {
        release();
        loop.wake();
      },
      opt,
    );
    box.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType !== "mouse") {
          return;
        }
        aim = point(e);
        loop.wake();
      },
      opt,
    );
    box.addEventListener(
      "pointerleave",
      () => {
        aim = undefined;
        loop.wake();
      },
      opt,
    );
    if (colorToggle) {
      box.addEventListener(
        "click",
        (e) => {
          full = !full;
          const part = age / COLOR_SWITCH_MS;
          if (part === 1) {
            spot = e.detail === 0 ? { x: 0.5, y: 0.5 } : point(e);
            age = 0;
          } else {
            age =
              COLOR_SWITCH_MS *
              (1 - Math.cbrt(1 - (1 - part) ** 3));
          }
          loop.wake();
        },
        opt,
      );
    }
    return () => {
      events.abort();
      stopPaletteWatch();
      stopPressWatch?.();
      stopZoom();
      loop.destroy();
    };
  };
}
