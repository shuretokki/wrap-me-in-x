// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

const MIN_CONTRAST = 4.5;
const MAX_SOFT_PAGE_PERCENT = 25;

/**
 * Measure how bright a colour looks.
 *
 * @param hex - Colour with three or six hex digits.
 * @returns Relative luminance from 0 to 1.
 */
// use https://www.w3.org/TR/WCAG22/#dfn-relative-luminance
export function luminance(hex: string) {
  const raw = hex.slice(1);
  const rgb =
    raw.length === 3 ? raw.replaceAll(/./g, "$&$&") : raw;
  const channel = (idx: number) => {
    const val =
      Number.parseInt(rgb.slice(idx, idx + 2), 16) / 255;
    return val <= 0.04045
      ? val / 12.92
      : ((val + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * channel(0) +
    0.7152 * channel(2) +
    0.0722 * channel(4)
  );
}

/**
 * Require readable contrast between two colours.
 *
 * @param label - Pair to name in an error.
 * @param page - Luminance of a background.
 * @param ink - Luminance of text on it.
 * @throws Error when contrast is below 4.5 to 1.
 */
export function requireContrast(
  label: string,
  page: number,
  ink: number,
) {
  const ratio =
    (Math.max(page, ink) + 0.05) / (Math.min(page, ink) + 0.05);
  if (ratio < MIN_CONTRAST) {
    throw new Error(
      `${label} is ${ratio.toFixed(2)}:1, need 4.5:1`,
    );
  }
}

/**
 * Find how much page colour quiet text can take and stay readable.
 *
 * @param page - Luminance of a background.
 * @param ink - Luminance of text on it.
 * @returns Share of page colour in percent.
 */
export function softPagePercent(page: number, ink: number) {
  const limit =
    ink > page
      ? MIN_CONTRAST * (page + 0.05) - 0.05
      : (page + 0.05) / MIN_CONTRAST - 0.05;
  const percent = Math.floor(
    (100 * (ink - limit)) / (ink - page),
  );
  return Math.max(0, Math.min(MAX_SOFT_PAGE_PERCENT, percent));
}
