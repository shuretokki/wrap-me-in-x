import { expect, test } from "bun:test";
import fc from "fast-check";
import {
  notchedWindow,
  placePicture,
  visibleArea,
  windowGaps,
} from "../../src/lib/ink/zoom";

const size = fc.record({
  width: fc.integer({ min: 50, max: 3000 }),
  height: fc.integer({ min: 50, max: 3000 }),
});
const canvas = { width: 1400, height: 900 };
const thumbnail = {
  left: 460,
  top: 200,
  width: 500,
  height: 320,
};

test("covers a canvas without a thumbnail", () => {
  fc.assert(
    fc.property(size, size, (box, picture) => {
      const { crop, shift } = placePicture(box, picture);
      expect(Math.max(crop.x, crop.y)).toBeCloseTo(1);
      expect(shift).toEqual({ x: 0, y: 0 });
    }),
  );
});

test("starts where a thumbnail shows its picture", () => {
  fc.assert(
    fc.property(size, (picture) => {
      const { crop, shift } = placePicture(canvas, picture, {
        from: thumbnail,
        progress: 0,
      });
      const inside = placePicture(thumbnail, picture);
      expect(
        (crop.x * thumbnail.width) / canvas.width,
      ).toBeCloseTo(inside.crop.x);
      const middle =
        (thumbnail.left + thumbnail.width / 2) / canvas.width;
      expect((middle - 0.5) * crop.x + shift.x).toBeCloseTo(0);
    }),
  );
});

test("never shows an area outside a picture through its window", () => {
  fc.assert(
    fc.property(
      size,
      fc.double({ min: 0, max: 1, noNaN: true }),
      (picture, progress) => {
        const { crop, shift } = placePicture(canvas, picture, {
          from: thumbnail,
          progress,
        });
        const left =
          (thumbnail.left * (1 - progress)) / canvas.width;
        const top =
          (thumbnail.top * (1 - progress)) / canvas.height;
        expect(
          (left - 0.5) * crop.x + shift.x,
        ).toBeGreaterThanOrEqual(-0.500001);
        expect(
          (top - 0.5) * crop.y + shift.y,
        ).toBeGreaterThanOrEqual(-0.500001);
      },
    ),
  );
});

test("opens a window from a thumbnail to a full canvas", () => {
  expect(
    windowGaps(canvas, { from: thumbnail, progress: 0 }),
  ).toEqual({
    top: 200,
    right: 440,
    bottom: 380,
    left: 460,
  });
  expect(
    windowGaps(canvas, { from: thumbnail, progress: 1 }),
  ).toEqual({
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  });
});

test("cuts a window with stepped corners in clockwise order", () => {
  const gaps = { top: 10, right: 20, bottom: 30, left: 40 };
  const points = notchedWindow(gaps, 4).slice(8, -1).split(", ");
  expect(points).toHaveLength(20);
  expect(points.slice(0, 5)).toEqual([
    "40px 18px",
    "44px 18px",
    "44px 14px",
    "48px 14px",
    "48px 10px",
  ]);
  expect(points[5]).toBe("calc(100% - 28px) 10px");
  expect(points[10]).toBe(
    "calc(100% - 20px) max(0px,100% - 38px)",
  );
  expect(points[15]).toBe("48px max(0px,100% - 30px)");
});

test("cuts a window straight across below a ceiling", () => {
  const gaps = { top: 10, right: 20, bottom: 30, left: 40 };
  const points = notchedWindow(gaps, 4, 60)
    .slice(8, -1)
    .split(", ");
  expect(points).toHaveLength(20);
  for (const point of points.slice(0, 10)) {
    expect(point).toEndWith(" 60px");
  }
  for (const point of points.slice(10)) {
    expect(point).toContain(" max(60px,100% - ");
  }
});

test("draws every pixel that a growing window shows", () => {
  fc.assert(
    fc.property(
      fc.double({ min: 0, max: 1, noNaN: true }),
      fc.integer({ min: -300, max: 850 }),
      (progress, top) => {
        const zoom = { from: { ...thumbnail, top }, progress };
        const gaps = windowGaps(canvas, zoom);
        const area = visibleArea(canvas, zoom);
        const right = area.x + area.width;
        const bottom = area.y + area.height;
        expect(area.x).toBeLessThanOrEqual(gaps.left);
        expect(area.y).toBeLessThanOrEqual(Math.max(0, gaps.top));
        expect(right).toBeGreaterThanOrEqual(
          canvas.width - gaps.right,
        );
        expect(bottom).toBeGreaterThanOrEqual(
          canvas.height - Math.max(0, gaps.bottom),
        );
        expect(bottom).toBeLessThanOrEqual(canvas.height);
      },
    ),
  );
});
