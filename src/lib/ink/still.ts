import type { Attachment } from "svelte/attachments";
import type { Site } from "../content/schema";
import { backgrounds } from "./backgrounds";
import { readInkPalette } from "./ink";
import { createShaderRenderer } from "./press";
import type { ShaderRenderer } from "./press";

const PIXEL_PX = 2;
const MOMENT_SEC = 9;
const COMPILE_LIMIT_MS = 4000;

type Name = Site["background"]["shader"];

// browsers allow few graphics contexts, which makes samples wait.
let queue = Promise.resolve();

function compile(gpu: ShaderRenderer) {
  return new Promise<void>((resolve) => {
    if (gpu.state() !== "waiting") {
      resolve();
      return;
    }
    gpu.watch(resolve);
    setTimeout(resolve, COMPILE_LIMIT_MS);
  });
}

async function paint(el: HTMLCanvasElement, name: Name) {
  const ctx = el.getContext("2d");
  const shader = backgrounds[name];
  const gpu =
    ctx !== null && el.isConnected
      ? createShaderRenderer(shader.fragment)
      : null;
  if (ctx === null || gpu === null) {
    return;
  }
  await compile(gpu);
  const width = Math.round(el.clientWidth / PIXEL_PX);
  const height = Math.round(el.clientHeight / PIXEL_PX);
  if (gpu.state() === "ready" && width * height > 0) {
    const colors = readInkPalette(el);
    shader.set(gpu, {
      width,
      height,
      time: MOMENT_SEC,
      colors,
      pixelSize: PIXEL_PX,
    });
    gpu.print(ctx, { width, height });
    el.toggleAttribute("data-drawn", true);
  }
  gpu.destroy();
}

/**
 * Draw one moment of a moving background as a small sample.
 *
 * A hidden canvas waits until it shows.
 *
 * @param name - Background to show.
 * @returns Canvas attachment that frees its graphics context.
 */
export const drawStill =
  (name: Name): Attachment<HTMLCanvasElement> =>
  (el) => {
    const watch = new ResizeObserver(() => {
      if (el.clientWidth > 0) {
        watch.disconnect();
        queue = queue.then(() => paint(el, name)).catch(() => {});
      }
    });
    watch.observe(el);
    return () => watch.disconnect();
  };
