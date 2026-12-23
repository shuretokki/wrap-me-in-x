import { expect, test } from "bun:test";
import fc from "fast-check";
import { coverShare, windowShift } from "../../src/lib/ink/zoom";

const side = fc.integer({ min: 50, max: 3000 });
const size = fc.record({ width: side, height: side });

function offset(transform: string) {
  const [x = 0, y = 0] =
    transform.match(/-?[\d.]+/g)?.map(Number) ?? [];
  return { x, y };
}

test("covers a canvas without stretching a picture", () => {
  fc.assert(
    fc.property(size, size, (canvas, picture) => {
      const { x, y } = coverShare(canvas, picture);
      expect(Math.max(x, y)).toBeCloseTo(1);
      expect(
        (picture.width * x) / (picture.height * y),
      ).toBeCloseTo(canvas.width / canvas.height);
    }),
  );
});

test("shows only a window with its picture in the middle", () => {
  const screen = { width: 400, height: 800 };
  fc.assert(
    fc.property(
      fc.record({
        left: fc.integer({ min: 0, max: 200 }),
        top: fc.integer({ min: 0, max: 500 }),
        width: fc.integer({ min: 20, max: 200 }),
        height: fc.integer({ min: 20, max: 300 }),
      }),
      (to) => {
        const { left, top, width, height } = to;
        const shift = windowShift(screen, to);
        const outer = offset(shift.outer);
        const middle = offset(shift.middle);
        const picture = offset(shift.picture);
        expect(outer).toEqual({ x: left, y: top });
        expect(outer.x + middle.x + screen.width).toBe(
          left + width,
        );
        expect(outer.y + middle.y + screen.height).toBe(
          top + height,
        );
        expect(outer.x + middle.x + picture.x).toBeCloseTo(
          left + width / 2 - screen.width / 2,
        );
        expect(outer.y + middle.y + picture.y).toBeCloseTo(
          top + height / 2 - screen.height / 2,
        );
      },
    ),
  );
});
