import {
  ditheringFragmentShader,
  DitheringShapes,
  DitheringTypes,
} from "@paper-design/shaders";
import type { BackgroundShader } from "#lib/ink/background.ts";

const DITHERING_INTERVAL_MS = 33;

/**
 * Draw one of Paper Shaders' dithered shapes.
 *
 * @param shape - Shape to draw.
 * @returns Shader for our own renderer.
 */
export const dithering = (
  shape: keyof typeof DitheringShapes,
): BackgroundShader => ({
  interval: DITHERING_INTERVAL_MS,
  fragment: ditheringFragmentShader,
  set: (gpu, { width, height, time, colors, pixelSize }) => {
    gpu.setVec2Uniform("u_resolution", width, height);
    // one canvas pixel already covers several css pixels.
    gpu.setFloatUniform("u_pixelRatio", 1 / pixelSize);
    gpu.setFloatUniform("u_pxSize", pixelSize);
    gpu.setFloatUniform("u_originX", 0.5);
    gpu.setFloatUniform("u_originY", 0.5);
    gpu.setFloatUniform("u_scale", 1);
    gpu.setFloatUniform("u_shape", DitheringShapes[shape]);
    gpu.setFloatUniform("u_type", DitheringTypes["8x8"]);
    gpu.setVec4Uniform("u_colorFront", [...colors.ink, 1]);
    gpu.setVec4Uniform("u_colorBack", [...colors.paper, 1]);
    gpu.setFloatUniform("u_time", time);
  },
});
