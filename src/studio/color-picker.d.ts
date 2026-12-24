import type { Component } from "svelte";

/** Part of our colour picker library that we use. */
declare const ColorPicker: Component<{
  hex: string;
  isDialog: boolean;
  isAlpha: boolean;
  sliderDirection: "horizontal" | "vertical";
  textInputModes: Array<"hex" | "rgb" | "hsv">;
  onInput: (color: { hex: string | null }) => void;
}>;
export default ColorPicker;
