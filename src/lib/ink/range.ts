type LuminanceRange = [
  low: number,
  high: number,
  exponent: number,
];

/**
 * Measure which tones an image uses, for even ink coverage.
 *
 * @param pixels - RGBA bytes, four per pixel.
 * @returns Low and high luminance on a normalized scale, then an exponent that balances midtones.
 */
export function measureLuminanceRange(
  pixels: Uint8Array | Uint8ClampedArray,
): LuminanceRange {
  const tones: Array<number> = [];
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const r = pixels[i] ?? 0;
    const g = pixels[i + 1] ?? 0;
    const b = pixels[i + 2] ?? 0;
    tones.push((r * 0.3 + g * 0.59 + b * 0.11) / 255);
  }
  tones.sort((a, b) => a - b);
  const at = (frac: number) =>
    tones[Math.floor(frac * (tones.length - 1))] ?? 0;
  const low = at(0.03);
  const high = Math.max(at(0.985), low + 0.2);
  const mid = Math.min(
    0.9,
    Math.max(0.05, (at(0.5) - low) / (high - low)),
  );
  return [
    low,
    high,
    Math.min(1.5, Math.max(0.5, Math.log(0.45) / Math.log(mid))),
  ];
}
