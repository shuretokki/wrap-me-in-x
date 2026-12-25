import type { Site } from "#lib/content/schema.ts";
import type { BackgroundShader } from "#lib/ink/background.ts";
import { dithering } from "./dithering";

/** Every moving background a site can choose. */
export const backgrounds: Record<
  Site["background"]["shader"],
  BackgroundShader
> = {
  noise: dithering("simplex"),
  warp: dithering("warp"),
  dots: dithering("dots"),
  waves: dithering("wave"),
  ripple: dithering("ripple"),
  swirl: dithering("swirl"),
};
