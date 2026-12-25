// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import type { Look } from "#lib/content/schema.ts";
import {
  luminance,
  contrastProblem,
  softPagePercent,
} from "./contrast.ts";
import { fontStyles } from "./fonts.ts";
import { shapeOf } from "./shape.ts";

const RAISED_INK_PERCENT = 5;
const LINE_INK_PERCENT = 14;
const DARK_EDGE_PERCENT = 50;

type Theme = "light" | "dark";
type Palette = NonNullable<Look[Theme]>;
type Report = (field: string, message: string) => void;
/** Our default theme file with somewhere to send its problems. */
interface Source {
  theme: string;
  report: Report;
  /** Whether buttons use our light colour. */
  light: boolean;
}

function mix(base: string, added: string, percent: number) {
  return `color-mix(in srgb-linear, ${base}, ${added} ${percent}%)`;
}

function readColor(source: Source, token: string, theme: Theme) {
  const [, light, dark] =
    new RegExp(
      `${token}:\\s*light-dark\\(\\s*(#[\\da-f]{3,6})\\s*,\\s*(#[\\da-f]{3,6})\\s*\\)`,
      "i",
    ).exec(source.theme) ?? [];
  const val = theme === "light" ? light : dark;
  if (val === undefined) {
    source.report("", `Expected two hex colours for ${token}`);
  }
  return val ?? "#000";
}

function checkLightButton(
  theme: Theme,
  { paper, ink }: { paper: number; ink: number },
  report: Report,
) {
  // pointing at a light button fills it with our line colour.
  const share = LINE_INK_PERCENT / 100;
  const face = paper * (1 - share) + ink * share;
  const label = `${theme} text on light buttons`;
  const msg = contrastProblem(label, face, ink);
  if (msg !== undefined) {
    report(`${theme}.text`, msg);
  }
}

function themeStyles(look: Palette, theme: Theme, source: Source) {
  const page = look.page ?? readColor(source, "--color-page", theme);
  const text = look.text ?? readColor(source, "--color-ink", theme);
  const accent =
    look.accent ?? readColor(source, "--color-accent", theme);
  const paper = luminance(page);
  const ink = luminance(text);
  for (const [field, level] of Object.entries({
    text: ink,
    accent: luminance(accent),
  })) {
    const label = `${theme} ${field} on page`;
    const msg = contrastProblem(label, paper, level);
    if (msg !== undefined) {
      source.report(`${theme}.${field}`, msg);
    }
  }
  if (source.light) {
    checkLightButton(theme, { paper, ink }, source.report);
  }
  const neutral =
    look.page === undefined && look.text === undefined
      ? {}
      : {
          "--color-raised": mix(page, text, RAISED_INK_PERCENT),
          "--color-line": mix(page, text, LINE_INK_PERCENT),
          "--color-soft": mix(text, page, softPagePercent(paper, ink)),
        };
  return {
    "--color-page": look.page,
    "--color-ink": look.text,
    "--color-accent": look.accent,
    "--color-picture": look.picture,
    "--color-picture-base":
      theme === "light" ? look.picture : look.page,
    "--color-background": look.background,
    ...neutral,
  };
}

const corners = {
  square: { small: "0", large: "0" },
  round: { small: "999px", large: "var(--space-4)" },
};

function shapeStyles(look: Look) {
  const shape = shapeOf(look);
  if (shape === "notched") {
    return [];
  }
  const { small, large } = corners[shape];
  return [
    `--corner: ${small};`,
    `--corner-large: ${large};`,
    `--shape: inset(0 round ${small});`,
    `--shape-large: inset(0 round ${large});`,
    "--stepped: initial;",
  ];
}

// a pale dark accent looks washed out as a face. keep a deep one.
function accentButton(look: Look, source: Source) {
  const { page, text, accent } = look.light ?? {};
  const paper = page ?? readColor(source, "--color-page", "light");
  const ink = text ?? readColor(source, "--color-ink", "light");
  const deep = accent ?? readColor(source, "--color-accent", "light");
  // a lighter face stands out more on a dark page.
  const white = luminance(paper);
  const share = softPagePercent(white, luminance(deep));
  // a mix could match our words when they sit between both colours.
  const between = luminance(deep) > white !== luminance(ink) > white;
  const edge = between ? ink : mix(deep, ink, DARK_EDGE_PERCENT);
  return [
    `--button-face: light-dark(${deep}, ${mix(deep, paper, share)});`,
    `--button-text: ${paper};`,
    `--button-edge: light-dark(${ink}, ${edge});`,
  ];
}

function buttonStyles(look: Look, source: Source) {
  switch (look.buttons?.color) {
    case "accent":
      return accentButton(look, source);
    case "light":
      return [
        "--button-face: var(--color-raised);",
        "--button-text: var(--color-ink);",
        "--button-edge: var(--color-line);",
      ];
    default:
      return [];
  }
}

function partStyles(look: Look, source: Source) {
  const tokens = [...shapeStyles(look), ...buttonStyles(look, source)];
  const { background } = look;
  if (background?.strength !== undefined) {
    tokens.push(`--background-strength: ${background.strength};`);
  }
  return tokens;
}

/**
 * Write CSS that applies one site's look over our default theme.
 *
 * @param look - Checked look settings.
 * @param theme - Source of our default theme file.
 * @param report - Receives each colour pair that is hard to read,
 * and each default colour that our theme file lacks.
 * @returns Font imports, changed tokens and word spacing as CSS.
 */
export function lookStyles(look: Look, theme: string, report: Report) {
  const source = {
    theme,
    report,
    light: look.buttons?.color === "light",
  };
  const light = new Map<string, string | undefined>(
    Object.entries(themeStyles(look.light ?? {}, "light", source)),
  );
  const dark = new Map<string, string | undefined>(
    Object.entries(themeStyles(look.dark ?? {}, "dark", source)),
  );
  const { imports, tokens, spacing } = fontStyles(look);
  tokens.push(...partStyles(look, source));
  for (const name of new Set([...light.keys(), ...dark.keys()])) {
    const day = light.get(name);
    const night = dark.get(name);
    if (day !== undefined || night !== undefined) {
      tokens.push(
        `${name}: light-dark(${day ?? readColor(source, name, "light")}, ${night ?? readColor(source, name, "dark")});`,
      );
    }
  }
  const root =
    tokens.length === 0 ? "" : `:root {\n  ${tokens.join("\n  ")}\n}`;
  return [...imports, root, spacing]
    .filter((part) => part !== "")
    .join("\n");
}
