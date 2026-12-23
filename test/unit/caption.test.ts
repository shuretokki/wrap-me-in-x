import { expect, test } from "bun:test";
import { placeCaption } from "../../src/lib/ink/caption";

const start = { x: 100, y: 500, scale: 0.5, width: 200 };
const home = { x: 0, y: 700, width: 360 };

test("starts on its thumbnail title and shows only that title", () => {
  expect(placeCaption(start, home, 0)).toEqual({
    transform: "translate(100px, -200px) scale(0.5)",
    clipPath: "inset(0 160px 0 0)",
  });
});

test("rests in place at full size", () => {
  expect(placeCaption(start, home, 1)).toEqual({
    transform: "translate(0px, 0px) scale(1)",
    clipPath: "inset(0 0px 0 0)",
  });
});

test("never cuts into a title wider than its block", () => {
  const { clipPath } = placeCaption(
    { ...start, width: 500 },
    home,
    0,
  );
  expect(clipPath).toBe("inset(0 0px 0 0)");
});
