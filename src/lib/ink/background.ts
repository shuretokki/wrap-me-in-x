import type { Attachment } from "svelte/attachments";
import fragment from "./background.glsl?raw";
import { scheduleCanvasFrames } from "./frames";
import { readInkPalette, watchInkPalette } from "./ink";
import { createShaderRenderer } from "./press";

const FRAME_INTERVAL_MS = 100;

interface BackgroundOptions {
  /** Pace of movement, where 1 is normal and 0 holds still. */
  speed: number;
  /** Side of one drawn pixel in CSS pixels. */
  pixelSize: number;
}

/**
 * Draw a moving shader while a background canvas is visible.
 *
 * Canvas CSS colors set its ink and paper.
 *
 * @param read - Reads current pace and pixel size for each frame.
 * @returns Canvas attachment. Its setup returns undefined without a
 * 2D context.
 */
export const shaderBackground =
  (read: () => BackgroundOptions): Attachment<HTMLCanvasElement> =>
  (el) => {
    const ctx = el.getContext("2d");
    if (ctx === null) {
      return undefined;
    }
    let press: ReturnType<typeof createShaderRenderer> | undefined;
    let stopPressWatch: (() => void) | undefined;
    const mount = () => {
      if (press === undefined) {
        press = createShaderRenderer(fragment);
        stopPressWatch = press?.watch(() => loop.wake());
      }
      return press?.state() === "ready" ? press : null;
    };
    let colors = readInkPalette(el);
    let time = 4; // sec
    let wait = FRAME_INTERVAL_MS;
    const loop = scheduleCanvasFrames(
      el,
      ({ elapsed, paused }) => {
        const { speed, pixelSize } = read();
        const w = Math.round(el.clientWidth / pixelSize);
        const h = Math.round(el.clientHeight / pixelSize);
        if (w === 0 || h === 0) {
          return false;
        }
        wait += elapsed;
        time += (elapsed / 1000) * speed;
        if (
          !paused &&
          wait < FRAME_INTERVAL_MS &&
          el.width === w &&
          el.height === h
        ) {
          return true;
        }
        const gpu = mount();
        if (gpu === null) {
          return false;
        }
        wait = 0;
        gpu.setVec3Uniform("iResolution", [w, h, 1]);
        gpu.setVec3Uniform("uInk", colors.ink);
        gpu.setVec3Uniform("uPaper", colors.paper);
        gpu.setFloatUniform("uDay", Number(!colors.dark));
        gpu.setFloatUniform("iTime", time);
        gpu.print(ctx, { width: w, height: h });
        el.toggleAttribute("data-drawn", true);
        return true;
      },
      () => {
        wait = FRAME_INTERVAL_MS;
      },
    );
    const stopPaletteWatch = watchInkPalette(el, (val) => {
      colors = val;
      wait = FRAME_INTERVAL_MS;
      loop.draw();
      loop.wake();
    });
    return () => {
      stopPaletteWatch();
      stopPressWatch?.();
      loop.destroy();
    };
  };
