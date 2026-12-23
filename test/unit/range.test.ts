import { expect, test } from "bun:test";
import fc from "fast-check";
import { measureLuminanceRange } from "../../src/lib/ink/range";

test("measures luminance and ignores alpha", () => {
  const [low, high, exponent] = measureLuminanceRange(
    Uint8Array.of(
      0,
      0,
      0,
      0,
      95,
      95,
      95,
      100,
      255,
      255,
      255,
      255,
    ),
  );
  expect(low).toBe(0);
  expect(high).toBeCloseTo(95 / 255);
  expect(exponent).toBe(1.5);
});

test("keeps a usable range for flat pictures and empty samples", () => {
  fc.assert(
    fc.property(fc.integer({ min: 0, max: 255 }), (grey) => {
      const [low, high, exponent] = measureLuminanceRange(
        Uint8Array.of(grey, grey, grey, 255),
      );
      expect(low).toBeCloseTo(grey / 255);
      expect(high - low).toBeCloseTo(0.2);
      expect(exponent).toBe(0.5);
    }),
  );
  expect(measureLuminanceRange(new Uint8Array())).toEqual([
    0, 0.2, 0.5,
  ]);
});
