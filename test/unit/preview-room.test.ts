import { expect, test } from "bun:test";
import { scrollForPiece } from "#studio/preview-room.ts";

const room = { top: 100, bottom: 320 };

test("keeps a visible piece in place", () => {
  expect(scrollForPiece({ top: 100, bottom: 320 }, room)).toBe(0);
  expect(scrollForPiece({ top: 120, bottom: 180 }, room)).toBe(0);
});

test("reveals a piece past either edge", () => {
  expect(scrollForPiece({ top: 64, bottom: 120 }, room)).toBe(-36);
  expect(scrollForPiece({ top: 310, bottom: 360 }, room)).toBe(40);
});

test("aligns a tall piece at its start", () => {
  expect(scrollForPiece({ top: 300, bottom: 700 }, room)).toBe(200);
  expect(scrollForPiece({ top: 100, bottom: 500 }, room)).toBe(0);
});

test("returns zero when a card leaves no visible space", () => {
  expect(
    scrollForPiece({ top: 10, bottom: 30 }, { top: 100, bottom: 80 }),
  ).toBe(0);
});
