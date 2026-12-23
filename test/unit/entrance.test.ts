import { expect, test } from "bun:test";
import fc from "fast-check";
import {
  planSweep,
  startSweep,
} from "../../src/lib/ink/entrance";

const FRAME_MS = 16;
const LAST_MS = 3600;

test("rises from idle and fades back into it without a jump", () => {
  fc.assert(
    fc.property(
      fc.array(fc.double({ min: 0, max: 0.999, noNaN: true }), {
        minLength: 5,
        maxLength: 5,
      }),
      (picks) => {
        const sweep = planSweep(() => picks.shift() ?? 0);
        let last = sweep(0);
        let peak = 0;
        expect(last.strength).toBe(0);
        expect(last.shimmer).toBe(1);
        for (
          let age = FRAME_MS;
          age <= LAST_MS;
          age += FRAME_MS
        ) {
          const next = sweep(age);
          expect(
            Math.abs(next.strength - last.strength),
          ).toBeLessThan(0.15);
          expect(
            Math.abs(next.shimmer - last.shimmer),
          ).toBeLessThan(0.2);
          expect(
            Math.hypot(next.x - last.x, next.y - last.y),
          ).toBeLessThan(0.05);
          peak = Math.max(peak, next.strength);
          last = next;
        }
        expect(peak).toBeGreaterThan(1.8);
        expect(last.strength).toBeCloseTo(0);
        expect(last.shimmer).toBeCloseTo(1);
      },
    ),
  );
});

test("gives each picture a path of its own", () => {
  const [first, second] = [planSweep(), planSweep()];
  expect(first(600)).not.toEqual(second(600));
});

test("starts one sweep per picture source", () => {
  expect(startSweep("/first.webp")).toBe(true);
  expect(startSweep("/first.webp")).toBe(false);
  expect(startSweep("/second.webp")).toBe(true);
});

test("counts a skipped sweep as played", () => {
  expect(startSweep("/skipped.webp", true)).toBe(false);
  expect(startSweep("/skipped.webp")).toBe(false);
});
