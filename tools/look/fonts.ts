// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import type { Look } from "../../src/lib/content/schema.ts";

const fonts = {
  atkinson: {
    package: "@fontsource-variable/atkinson-hyperlegible-next",
    family: "--font-text",
    size: "--font-body",
    wordSpacing: "normal",
  },
  pixelify: {
    package: "@fontsource-variable/pixelify-sans",
    family: "--font-pixel",
    size: "--font-body",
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
    family:
      '"Bitcount Prop Single Variable", system-ui, sans-serif',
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
 * Choose fonts for body text and headings.
 *
 * @param look - Checked look settings.
 * @param read - Reads a default token.
 * @returns Imports of chosen fonts, changed tokens and word spacing.
 */
export function fontStyles(
  look: Look,
  read: (name: string) => string,
) {
  const body = fonts[look.bodyFont ?? "atkinson"];
  const head = fonts[look.headingFont ?? "pixelify"];
  const imports = [...new Set([body.package, head.package])].map(
    (pkg) => `@import "${pkg}";`,
  );
  const tokens: Array<string> = [];
  if (body.family !== "--font-text") {
    tokens.push(
      `--font-text: ${body.family};`,
      `--font-body: ${body.size};`,
    );
  }
  if (head.family !== "--font-pixel") {
    const family =
      head.family === "--font-text"
        ? read(head.family)
        : head.family;
    tokens.push(`--font-pixel: ${family};`);
  }
  const spacing =
    body.wordSpacing === "normal"
      ? ""
      : `body { word-spacing: ${body.wordSpacing}; }`;
  return { imports, tokens, spacing };
}
