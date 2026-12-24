import type { BackgroundShader } from "../background";
import fragment from "./smoke.glsl?raw";

const SMOKE_INTERVAL_MS = 66;

/** Slow volumetric smoke. */
export const smoke: BackgroundShader = {
  fragment,
  interval: SMOKE_INTERVAL_MS,
  set: (gpu, { width, height, time, colors }) => {
    gpu.setVec3Uniform("iResolution", [width, height, 1]);
    gpu.setVec3Uniform("uInk", colors.ink);
    gpu.setVec3Uniform("uPaper", colors.paper);
    gpu.setFloatUniform("uDay", Number(!colors.dark));
    gpu.setFloatUniform("iTime", time);
  },
};
