import type { Site } from "../../content/schema";
import type { BackgroundShader } from "../background";
import { dithering } from "./dithering";
import { smoke } from "./smoke";

/** Every moving background a site can choose. */
export const backgrounds: Record<
  Site["background"]["shader"],
  BackgroundShader
> = {
  smoke,
  noise: dithering("simplex"),
  warp: dithering("warp"),
  dots: dithering("dots"),
  waves: dithering("wave"),
  ripple: dithering("ripple"),
  swirl: dithering("swirl"),
};
