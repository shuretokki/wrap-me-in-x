// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import type { Look } from "../content/schema.ts";
import {
  luminance,
  contrastProblem,
  softPagePercent,
} from "./contrast.ts";
import { fontStyles } from "./fonts.ts";

const RAISED_INK_PERCENT = 5;
const LINE_INK_PERCENT = 14;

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
    "--color-on-accent": look.page,
    "--color-picture": look.picture,
    "--color-picture-base":
      theme === "light" ? look.picture : look.page,
    "--color-background": look.background,
    ...neutral,
  };
}

const shapes = {
  notched: "var(--notch)",
  square: "inset(0)",
  round: "inset(0 round var(--touch-size))",
};
const faces = {
  text: ["ink", "page", "accent"],
  accent: ["accent", "on-accent", "ink"],
  light: ["raised", "ink", "line"],
} as const;

function partStyles({ buttons, background }: Look) {
  const tokens: Array<string> = [];
  if (buttons?.shape !== undefined) {
    tokens.push(`--button-shape: ${shapes[buttons.shape]};`);
  }
  if (buttons?.color !== undefined) {
    const [face, text, edge] = faces[buttons.color];
    tokens.push(
      `--button-face: var(--color-${face});`,
      `--button-text: var(--color-${text});`,
      `--button-edge: var(--color-${edge});`,
    );
  }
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
  tokens.push(...partStyles(look));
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
