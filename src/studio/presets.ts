import type { Look } from "../lib/content/schema";

type Colours = Pick<Look, "light" | "dark">;

/** Colour sets that pass our contrast checks in both themes. */
export const palettes: Array<{ name: string; colours: Colours }> = [
  { name: "Blue", colours: { light: undefined, dark: undefined } },
  {
    name: "Green",
    colours: {
      light: {
        page: "#fbfdf9",
        text: "#17211a",
        accent: "#23713f",
        picture: "#1f5c36",
        background: "#dde6dc",
      },
      dark: {
        page: "#131c16",
        text: "#e6f1e8",
        accent: "#86d49d",
        picture: "#a5e0b5",
        background: "#25352a",
      },
    },
  },
  {
    name: "Pink",
    colours: {
      light: {
        page: "#fffafb",
        text: "#24161c",
        accent: "#b3245a",
        picture: "#98204e",
        background: "#eddde3",
      },
      dark: {
        page: "#22141b",
        text: "#f9e8ee",
        accent: "#ff9dbd",
        picture: "#ffb3cb",
        background: "#3f2532",
      },
    },
  },
  {
    name: "Orange",
    colours: {
      light: {
        page: "#ffffff",
        text: "#231a15",
        accent: "#a8421a",
        picture: "#8f3614",
        background: "#e9e0dc",
      },
      dark: {
        page: "#1f1713",
        text: "#f7ebe5",
        accent: "#ffab85",
        picture: "#ffbd9e",
        background: "#3a2a23",
      },
    },
  },
  {
    name: "Purple",
    colours: {
      light: {
        page: "#fcfaff",
        text: "#1d1729",
        accent: "#6b3fc4",
        picture: "#5a33a8",
        background: "#e3dcee",
      },
      dark: {
        page: "#1a1526",
        text: "#eee8fa",
        accent: "#bfa3ff",
        picture: "#cdb8ff",
        background: "#30274a",
      },
    },
  },
  {
    name: "Black",
    colours: {
      light: {
        page: "#ffffff",
        text: "#000000",
        accent: "#3c3c3c",
        picture: "#000000",
        background: "#e2e2e2",
      },
      dark: {
        page: "#000000",
        text: "#ffffff",
        accent: "#cfcfcf",
        picture: "#ffffff",
        background: "#2b2b2b",
      },
    },
  },
];

/** Every font with a plain name. */
export const fontNames = [
  ["pixelify", "Pixel"],
  ["jersey-10", "Narrow pixel"],
  ["geist-pixel", "Square pixel"],
  ["bitcount", "Dots"],
  ["atkinson", "Sans"],
  ["hanken", "Round sans"],
] as const;

const none = ["none", "None"] as const;

/** Ways to draw a picture, with plain names. */
export const patternNames = [
  none,
  ["squares", "Squares"],
  ["dots", "Dots"],
  ["lines", "Lines"],
  ["grain", "Grain"],
] as const;

/** Moving backgrounds, with plain names. */
export const backgroundNames = [
  none,
  ["smoke", "Smoke"],
  ["noise", "Noise"],
  ["warp", "Warp"],
  ["dots", "Dots"],
  ["waves", "Waves"],
  ["ripple", "Ripple"],
  ["swirl", "Swirl"],
] as const;
