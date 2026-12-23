import type { Attachment } from "svelte/attachments";
import sky from "./clouds.glsl?raw";
import { scheduleCanvasFrames } from "./frames";
import { readInkPalette, watchInkPalette } from "./ink";
import { createShaderRenderer } from "./press";

const CLOUD_FRAME_INTERVAL_MS = 100;
const CLOUD_RESOLUTION_DIVISOR = 4;

/**
 * Draw moving clouds while a background canvas is visible.
 *
 * @param el - Canvas whose CSS colors set ink and paper.
 * @returns Cleanup function, or undefined without a 2D context.
 */
export const clouds: Attachment<HTMLCanvasElement> = (el) => {
  const ctx = el.getContext("2d");
  if (ctx === null) {
    return undefined;
  }
  let press: ReturnType<typeof createShaderRenderer> | undefined;
  let stopPressWatch: (() => void) | undefined;
  const mount = () => {
    if (press === undefined) {
      press = createShaderRenderer(sky);
      stopPressWatch = press?.watch(() => loop.wake());
    }
    return press?.state() === "ready" ? press : null;
  };
  let colors = readInkPalette(el);
  let time = 4; // sec
  let wait = CLOUD_FRAME_INTERVAL_MS;
  const loop = scheduleCanvasFrames(
    el,
    ({ elapsed, paused }) => {
      const w = Math.round(
        el.clientWidth / CLOUD_RESOLUTION_DIVISOR,
      );
      const h = Math.round(
        el.clientHeight / CLOUD_RESOLUTION_DIVISOR,
      );
      if (w === 0 || h === 0) {
        return false;
      }
      wait += elapsed;
      time += elapsed / 1000;
      if (
        !paused &&
        wait < CLOUD_FRAME_INTERVAL_MS &&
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
      wait = CLOUD_FRAME_INTERVAL_MS;
    },
  );
  const stopPaletteWatch = watchInkPalette(el, (val) => {
    colors = val;
    wait = CLOUD_FRAME_INTERVAL_MS;
    loop.draw();
    loop.wake();
  });
  return () => {
    stopPaletteWatch();
    stopPressWatch?.();
    loop.destroy();
  };
};
