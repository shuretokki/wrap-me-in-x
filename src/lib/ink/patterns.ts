/** Ways to turn tones into pixels, in our picture shader's order. */
export const PATTERNS = ["squares", "dots", "lines", "grain"] as const;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/**
 * Find how light a pixel must be to stay paper, as our picture shader
 * does.
 *
 * @param pattern - Way to turn tones into pixels.
 * @param x - Column of a pixel, from 0.
 * @param y - Row of a pixel, from 0.
 * @returns Tone between 0 and 1.
 */
export function inkThreshold(
  pattern: (typeof PATTERNS)[number],
  x: number,
  y: number,
) {
  if (pattern === "dots") {
    const turn = Math.SQRT1_2 * 1.0472;
    const across = Math.cos((x + y) * turn);
    return 0.5 + 0.245 * (across + Math.cos((y - x) * turn));
  }
  if (pattern === "lines") {
    return 0.01 + 1.96 * Math.abs((((x + y) / 6) % 1) - 0.5);
  }
  if (pattern === "grain") {
    const wave = Math.sin(x * 127.1 + y * 311.7) * 43_758.5453;
    return 0.01 + 0.98 * (wave - Math.floor(wave));
  }
  return ((BAYER[(y % 4) * 4 + (x % 4)] ?? 0) + 0.5) / 16;
}
