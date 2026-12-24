import { expect, test } from "bun:test";
import {
  arcOf,
  PAGE_RATIO,
  PAGE_STEP,
  poseAt,
  shapeOf,
  viewOf,
} from "../../src/product/scene/pose";

const course = { end: 5.6, steps: 3, calm: false };
const all = Array.from({ length: 561 }, (_, i) => i / 100);

test("opens a ring into a strip and closes it again", () => {
  expect(poseAt(0, course)).toEqual({
    flat: 0,
    late: false,
    title: 1,
    step: -1,
  });
  expect(poseAt(2.5, course)).toMatchObject({ flat: 1, title: 0 });
  expect(poseAt(5.6, course)).toMatchObject({ flat: 0, late: true });
});

test("shows each headline once, in order", () => {
  const steps = all.map((y) => poseAt(y, course).step);
  const changes = steps.filter((step, i) => step !== steps[i - 1]);
  expect(changes).toEqual([-1, 0, 1, 2, -1]);
});

test("skips every stage between ring and strip for less motion", () => {
  const calm = { ...course, calm: true };
  const poses = all.map((y) => poseAt(y, calm));
  for (const stage of ["flat", "title"] as const) {
    expect(new Set(poses.map((el) => el[stage]))).toEqual(
      new Set([0, 1]),
    );
  }
});

test("finds a shortest way round for any turn", () => {
  for (const pages of [10, 24]) {
    const half = (pages / 2) * PAGE_STEP;
    for (const at of [-1000.5, -3, 0, 7.25, 999]) {
      for (let idx = 0; idx < pages; idx++) {
        expect(Math.abs(arcOf(idx, at, pages))).toBeLessThanOrEqual(
          half,
        );
      }
    }
    expect(arcOf(2, -2, pages)).toBeCloseTo(0);
    expect(arcOf(0, -1, pages)).toBeCloseTo(-PAGE_STEP);
    expect(arcOf(0, pages, pages)).toBeCloseTo(0);
  }
});

const phone = { width: 390, height: 800, top: 220, name: 40 };
const desk = { width: 1440, height: 810, top: 300, name: 50 };

test("lays a strip straight and gives phones a view of their own", () => {
  const strip = poseAt(2.5, course);
  const ring = poseAt(0, course);
  const { tilt, roll, x } = viewOf(strip, desk);
  expect([tilt, roll, x].map(Math.abs)).toEqual([0, 0, 0]);
  expect(shapeOf(phone, false).pages).toBeLessThan(
    shapeOf(desk, false).pages,
  );
  for (const screen of [phone, desk]) {
    const { bend, unit } = viewOf(ring, screen);
    expect((2 * bend) / unit).toBeLessThan(screen.width * 0.95);
  }
  const closing = poseAt(5.6, course);
  expect(viewOf(closing, phone).x).toBe(0);
  expect(viewOf(closing, desk).x).toBeGreaterThan(0);
});

test("starts a strip right below its headline on any screen", () => {
  for (const screen of [phone, desk]) {
    const view = viewOf(poseAt(2.5, course), screen);
    const { distance, y, focal, bend } = view;
    const scale = focal / (distance - bend);
    const top = ((1 - (y + 0.5) * scale) / 2) * screen.height;
    expect(top).toBeCloseTo(screen.top);
    const wide = (PAGE_RATIO * scale * screen.height) / 2;
    expect(wide).toBeLessThan(screen.width * 0.9);
  }
});
