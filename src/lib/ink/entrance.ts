const SWEEP_MS = { min: 2400, max: 3400 };
const RISE_SHARE = 0.22;
const LIGHT_GAIN = { min: 1.9, max: 2.6 };
const SHIMMER_GAIN = { min: 2, max: 3.5 };
const REACH = 0.85;
const played = new Set<string>();

type Pick = () => number;

const between = (
  range: { min: number; max: number },
  share: number,
) => range.min + (range.max - range.min) * share;

const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/**
 * Plan one light sweep with a direction, bend, speed and strength of its own.
 *
 * Light rises fast, then slows down and fades into idle shimmer.
 *
 * @param pick - Source of numbers from 0 up to 1.
 * @returns Function that maps milliseconds since entry to light position as a share of picture size, light strength, and shimmer strength. Strength ends at 0 and shimmer at 1.
 */
export function planSweep(pick: Pick = Math.random) {
  const angle = pick() * Math.PI * 2; // rad
  const bend = pick() - 0.5;
  const span = between(SWEEP_MS, pick()); // ms
  const light = between(LIGHT_GAIN, pick());
  const shake = between(SHIMMER_GAIN, pick());
  const x = Math.cos(angle);
  const y = Math.sin(angle);
  return (age: number) => {
    const t = Math.min(1, age / span);
    const beat =
      smooth(t / RISE_SHARE) * smooth((1 - t) / (1 - RISE_SHARE));
    const along = (2 * (1 - (1 - t) ** 2) - 1) * REACH;
    const aside = Math.sin(Math.PI * t) * bend;
    return {
      x: 0.5 + x * along - y * aside,
      y: 0.5 + y * along + x * aside,
      strength: beat * light,
      shimmer: 1 + beat * shake,
    };
  };
}

/**
 * Reserve one sweep per picture source for this page load.
 *
 * @param source - Picture source URL.
 * @param skip - Whether to count this sweep as played without showing it.
 * @returns True if this request starts a sweep, or false if this source already had one.
 */
export function startSweep(source: string, skip = false) {
  if (played.has(source)) {
    return false;
  }
  played.add(source);
  return !skip;
}
