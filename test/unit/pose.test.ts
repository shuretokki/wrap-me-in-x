import { expect, test } from "bun:test";
import {
  arcOf,
  PAGE_STEP,
  poseAt,
  restOnPages,
  RING_PAGES,
  viewOf,
} from "../../src/product/scene/pose";

const course = { end: 5.6, steps: 3, calm: false };
const all = Array.from({ length: 561 }, (_, i) => i / 100);

test("opens a ring into a strip and closes it again", () => {
  expect(poseAt(0, course)).toEqual({
    flat: 0,
    closing: 0,
    title: 1,
    step: -1,
  });
  expect(poseAt(2.5, course)).toMatchObject({ flat: 1, title: 0 });
  expect(poseAt(5.6, course)).toMatchObject({ flat: 0, closing: 1 });
});

test("shows each headline once, in order", () => {
  const steps = all.map((y) => poseAt(y, course).step);
  const changes = steps.filter((step, i) => step !== steps[i - 1]);
  expect(changes).toEqual([-1, 0, 1, 2, -1]);
});

test("skips every stage between ring and strip for less motion", () => {
  const calm = { ...course, calm: true };
  const poses = all.map((y) => poseAt(y, calm));
  for (const stage of ["flat", "closing", "title"] as const) {
    expect(new Set(poses.map((el) => el[stage]))).toEqual(
      new Set([0, 1]),
    );
  }
});

test("rests on whole pages only while pages lie flat", () => {
  expect(restOnPages(2.3, 0)).toBe(2.3);
  expect(restOnPages(-4, 1)).toBe(-4);
  expect(restOnPages(2.1, 1)).toBeLessThan(2.02);
  expect(restOnPages(2.9, 1)).toBeGreaterThan(2.98);
});

test("finds a shortest way round for any turn", () => {
  const half = (RING_PAGES / 2) * PAGE_STEP;
  for (const at of [-1000.5, -3, 0, 7.25, 999]) {
    for (let idx = 0; idx < RING_PAGES; idx++) {
      expect(Math.abs(arcOf(idx, at))).toBeLessThanOrEqual(half);
    }
  }
  expect(arcOf(2, -2)).toBeCloseTo(0);
  expect(arcOf(0, -1)).toBeCloseTo(-PAGE_STEP);
  expect(arcOf(0, RING_PAGES)).toBeCloseTo(0);
});

test("lays a strip straight and gives phones a view of their own", () => {
  const strip = poseAt(2.5, course);
  const ring = poseAt(0, course);
  const { tilt, roll, x } = viewOf(strip, 1.8);
  expect([tilt, roll, x].map(Math.abs)).toEqual([0, 0, 0]);
  expect(viewOf(ring, 0.5).distance).toBeGreaterThan(
    viewOf(ring, 1.8).distance,
  );
  const closing = poseAt(5.6, course);
  expect(viewOf(closing, 0.5).x).toBe(0);
  expect(viewOf(closing, 1.8).x).toBeGreaterThan(0);
});
