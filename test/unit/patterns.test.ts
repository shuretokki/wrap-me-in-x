import { expect, test } from "bun:test";
import { inkThreshold, PATTERNS } from "#lib/ink/patterns.ts";

test("gives each pattern its own even spread of tones", () => {
  const seen = new Set<string>();
  for (const pattern of PATTERNS) {
    const tones = Array.from({ length: 576 }, (_, i) =>
      inkThreshold(pattern, i % 24, Math.floor(i / 24)),
    );
    expect(Math.min(...tones)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...tones)).toBeLessThanOrEqual(1);
    const mean = tones.reduce((sum, tone) => sum + tone) / 576;
    expect(mean).toBeGreaterThan(0.4);
    expect(mean).toBeLessThan(0.6);
    seen.add(tones.join());
  }
  expect(seen.size).toBe(PATTERNS.length);
});
