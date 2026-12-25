import type { Look } from "#lib/content/schema.ts";

type Colours = Pick<Look, "light" | "dark">;

export const defaultColours = {
  light: {
    page: "#ffffff",
    text: "#17181f",
    accent: "#3448d6",
    picture: "#2938b8",
    background: "#dfe0e6",
  },
  dark: {
    page: "#171b31",
    text: "#e8ebf8",
    accent: "#97a5ff",
    picture: "#b3c2ff",
    background: "#2a304f",
  },
};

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

/** Every font by its own name. */
export const fontNames = [
  ["pixelify", "Pixelify Sans"],
  ["jersey-10", "Jersey 10"],
  ["geist-pixel", "Geist Pixel"],
  ["bitcount", "Bitcount Prop Single"],
  ["vt323", "VT323"],
  ["silkscreen", "Silkscreen"],
  ["atkinson", "Atkinson Hyperlegible Next"],
  ["hanken", "Hanken Grotesk"],
  ["inter", "Inter"],
  ["space-grotesk", "Space Grotesk"],
  ["bricolage", "Bricolage Grotesque"],
  ["newsreader", "Newsreader"],
  ["instrument-serif", "Instrument Serif"],
  ["jetbrains-mono", "JetBrains Mono"],
] as const;

/** Heading and text fonts that suit each other. */
export const fontPairs = [
  { headingFont: "pixelify", bodyFont: "atkinson" },
  { headingFont: "geist-pixel", bodyFont: "hanken" },
  { headingFont: "jersey-10", bodyFont: "atkinson" },
  { headingFont: "bitcount", bodyFont: "hanken" },
  { headingFont: "vt323", bodyFont: "vt323" },
  { headingFont: "silkscreen", bodyFont: "space-grotesk" },
  { headingFont: "hanken", bodyFont: "hanken" },
  { headingFont: "atkinson", bodyFont: "atkinson" },
  { headingFont: "inter", bodyFont: "inter" },
  { headingFont: "space-grotesk", bodyFont: "inter" },
  { headingFont: "bricolage", bodyFont: "inter" },
  { headingFont: "newsreader", bodyFont: "newsreader" },
  { headingFont: "instrument-serif", bodyFont: "inter" },
  { headingFont: "jetbrains-mono", bodyFont: "jetbrains-mono" },
] as const;

/** Ways to draw a picture, with plain names. */
export const patternNames = [
  ["none", "None"],
  ["squares", "Squares"],
  ["dots", "Dots"],
  ["lines", "Lines"],
  ["grain", "Grain"],
] as const;

/** Moving backgrounds, with plain names. */
export const backgroundNames = [
  ["none", "None"],
  ["noise", "Noise"],
  ["warp", "Warp"],
  ["dots", "Dots"],
  ["waves", "Waves"],
  ["ripple", "Ripple"],
  ["swirl", "Swirl"],
] as const;

/** Icon sets by their own names. */
export const iconNames = [
  ["pixelarticons", "Pixelarticons"],
  ["lucide", "Lucide"],
  ["phosphor", "Phosphor"],
  ["hugeicons", "Hugeicons"],
] as const;

/** Outlines, with plain names. */
export const shapeNames = [
  ["notched", "Notched"],
  ["square", "Square"],
  ["round", "Round"],
] as const;

/** Button colours, named after a colour they follow. */
export const buttonColours = [
  ["text", "Text"],
  ["accent", "Accent"],
  ["light", "Light"],
] as const;

/** Shader of one picture, next to what all others use. */
export const ownEffectNames = [
  ["all", "Same as others"],
  ["original", "Original"],
  ["squares", "Squares"],
  ["dots", "Dots"],
  ["lines", "Lines"],
  ["grain", "Grain"],
] as const;

/** What a visitor sees before a tap. */
export const showNames = [
  ["shader", "Shader"],
  ["original", "Original"],
] as const;

/** Footer arrangements. */
export const layoutNames = [
  ["standard", "Left"],
  ["centered", "Center"],
] as const;
