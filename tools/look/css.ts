// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import type { Look } from "../../src/lib/content/schema.ts";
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
type ReadToken = (name: string) => string;
type ReportContrast = (field: string, message: string) => void;

function mix(base: string, added: string, percent: number) {
  return `color-mix(in srgb-linear, ${base}, ${added} ${percent}%)`;
}

function readColor(read: ReadToken, token: string, theme: Theme) {
  const [, light, dark] =
    /^light-dark\(\s*(#[\da-f]{3,6})\s*,\s*(#[\da-f]{3,6})\s*\)$/i.exec(
      read(token),
    ) ?? [];
  const val = theme === "light" ? light : dark;
  if (val === undefined) {
    throw new Error(`Expected two hex colours for ${token}`);
  }
  return val;
}

function themeStyles(
  look: Palette,
  theme: Theme,
  read: ReadToken,
  report: ReportContrast,
) {
  const page =
    look.page ?? readColor(read, "--color-page", theme);
  const text = look.text ?? readColor(read, "--color-ink", theme);
  const accent =
    look.accent ?? readColor(read, "--color-lapis", theme);
  const paper = luminance(page);
  const ink = luminance(text);
  for (const [field, level] of Object.entries({
    text: ink,
    accent: luminance(accent),
  })) {
    const label = `${theme} ${field} on page`;
    const msg = contrastProblem(label, paper, level);
    if (msg !== undefined) {
      report(`${theme}.${field}`, msg);
    }
  }
  const neutral =
    look.page === undefined && look.text === undefined
      ? {}
      : {
          "--color-raised": mix(page, text, RAISED_INK_PERCENT),
          "--color-line": mix(page, text, LINE_INK_PERCENT),
          "--color-soft": mix(
            text,
            page,
            softPagePercent(paper, ink),
          ),
        };
  return {
    "--color-page": look.page,
    "--color-ink": look.text,
    "--color-lapis": look.accent,
    "--color-on-lapis": look.page,
    "--color-print-ink": look.picture,
    "--color-picture-base":
      theme === "light" ? look.picture : look.page,
    "--color-cloud-ink": look.clouds,
    ...neutral,
  };
}

/**
 * Write CSS that applies one site's look over our default theme.
 *
 * @param look - Checked look settings.
 * @param theme - Source of our default theme file.
 * @param report - Callback for each contrast failure. By default,
 * a contrast failure throws an error.
 * @returns Font imports, changed tokens and word spacing as CSS.
 * @throws Error if a required theme token is missing or invalid,
 * or if a contrast failure has no callback.
 */
export function lookStyles(
  look: Look,
  theme: string,
  report: ReportContrast = (_, msg) => {
    throw new Error(msg);
  },
) {
  const read = (name: string) => {
    const val = new RegExp(`${name}:\\s*([^;]+);`).exec(
      theme,
    )?.[1];
    if (val === undefined) {
      throw new Error(`Missing ${name} in our default theme`);
    }
    return val.trim();
  };
  const light = new Map<string, string | undefined>(
    Object.entries(
      themeStyles(look.light ?? {}, "light", read, report),
    ),
  );
  const dark = new Map<string, string | undefined>(
    Object.entries(
      themeStyles(look.dark ?? {}, "dark", read, report),
    ),
  );
  const { imports, tokens, spacing } = fontStyles(look, read);
  for (const name of new Set([...light.keys(), ...dark.keys()])) {
    const day = light.get(name);
    const night = dark.get(name);
    if (day !== undefined || night !== undefined) {
      tokens.push(
        `${name}: light-dark(${day ?? readColor(read, name, "light")}, ${night ?? readColor(read, name, "dark")});`,
      );
    }
  }
  const root =
    tokens.length === 0
      ? ""
      : `:root {\n  ${tokens.join("\n  ")}\n}`;
  return [...imports, root, spacing]
    .filter((part) => part !== "")
    .join("\n");
}
