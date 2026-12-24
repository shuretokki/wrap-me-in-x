// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import type { Look } from "../content/schema.ts";

const fonts = {
  atkinson: {
    package: "@fontsource-variable/atkinson-hyperlegible-next",
    family:
      '"Atkinson Hyperlegible Next Variable", system-ui, sans-serif',
    size: "1.0625rem",
    wordSpacing: "normal",
  },
  pixelify: {
    package: "@fontsource-variable/pixelify-sans",
    family: '"Pixelify Sans Variable", system-ui, sans-serif',
    size: "1.0625rem",
    wordSpacing: "normal",
  },
  hanken: {
    package: "@fontsource-variable/hanken-grotesk",
    family: '"Hanken Grotesk Variable", system-ui, sans-serif',
    size: "1rem",
    wordSpacing: "normal",
  },
  "jersey-10": {
    package: "@fontsource/jersey-10",
    family: '"Jersey 10", system-ui, sans-serif',
    size: "calc(7rem / 6)",
    wordSpacing: "normal",
  },
  bitcount: {
    package: "@fontsource-variable/bitcount-prop-single",
    family: '"Bitcount Prop Single Variable", system-ui, sans-serif',
    size: "1.125rem",
    wordSpacing: "0.18em",
  },
  "geist-pixel": {
    package: "@fontsource-variable/geist-pixel",
    family: '"Geist Pixel Variable", system-ui, sans-serif',
    size: "1rem",
    wordSpacing: "normal",
  },
};

/**
 * Choose fonts for text, headings and buttons.
 *
 * @param look - Checked look settings.
 * @returns Imports of chosen fonts, changed tokens and word spacing.
 */
export function fontStyles(look: Look) {
  const { bodyFont, headingFont, buttonFont } = look;
  const body = fonts[bodyFont ?? "atkinson"];
  const head = fonts[headingFont ?? "pixelify"];
  const button = buttonFont === undefined ? head : fonts[buttonFont];
  const packages = [body, head, button].map((el) => el.package);
  const imports = [...new Set(packages)].map(
    (pkg) => `@import "${pkg}";`,
  );
  const tokens: Array<string> = [];
  if (bodyFont !== undefined) {
    tokens.push(
      `--font-text: ${body.family};`,
      `--font-body: ${body.size};`,
    );
  }
  if (headingFont !== undefined) {
    tokens.push(`--font-heading: ${head.family};`);
  }
  if (buttonFont !== undefined) {
    tokens.push(`--font-button: ${button.family};`);
  }
  const spacing =
    body.wordSpacing === "normal"
      ? ""
      : `body { word-spacing: ${body.wordSpacing}; }`;
  return { imports, tokens, spacing };
}
