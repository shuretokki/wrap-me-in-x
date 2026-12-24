import type { Attachment } from "svelte/attachments";
import { scheduleCanvasFrames } from "./frames";
import { readInkPalette, watchInkPalette } from "./ink";
import { createShaderRenderer } from "./press";
import type { ShaderRenderer } from "./press";

interface BackgroundFrame {
  width: number;
  height: number;
  /** Seconds since this background started. */
  time: number;
  colors: ReturnType<typeof readInkPalette>;
  pixelSize: number;
}

/** One moving pattern behind a page. */
export interface BackgroundShader {
  /** Shortest time between two drawings. */
  interval: number; // ms
  fragment: string;
  /** Hand one frame's values to a shader. */
  set: (gpu: ShaderRenderer, frame: BackgroundFrame) => void;
}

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
 * @param shader - Pattern to draw.
 * @param read - Reads current pace and pixel size for each frame.
 * @returns Canvas attachment. Its setup returns undefined without a
 * 2D context.
 */
export const shaderBackground =
  (
    shader: BackgroundShader,
    read: () => BackgroundOptions,
  ): Attachment<HTMLCanvasElement> =>
  (el) => {
    const ctx = el.getContext("2d");
    if (ctx === null) {
      return undefined;
    }
    let press: ReturnType<typeof createShaderRenderer> | undefined;
    let stopPressWatch: (() => void) | undefined;
    const mount = () => {
      if (press === undefined) {
        press = createShaderRenderer(shader.fragment);
        stopPressWatch = press?.watch(() => loop.wake());
      }
      return press?.state() === "ready" ? press : null;
    };
    let colors = readInkPalette(el);
    let time = 4; // sec
    let wait = 0;
    let stale = true;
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
          !stale &&
          (speed === 0 || wait < shader.interval) &&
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
        stale = false;
        shader.set(gpu, {
          width: w,
          height: h,
          time,
          colors,
          pixelSize,
        });
        gpu.print(ctx, { width: w, height: h });
        el.toggleAttribute("data-drawn", true);
        return true;
      },
      () => {
        stale = true;
      },
    );
    const stopPaletteWatch = watchInkPalette(el, (val) => {
      colors = val;
      stale = true;
      loop.draw();
      loop.wake();
    });
    return () => {
      stopPaletteWatch();
      stopPressWatch?.();
      loop.destroy();
      press?.destroy();
    };
  };
