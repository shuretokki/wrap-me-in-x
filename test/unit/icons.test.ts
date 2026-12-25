import { expect, test } from "bun:test";
import { lookSchema } from "../../src/lib/content/schema";
import hugeicons from "../../src/lib/icons/hugeicons.json";
import lucide from "../../src/lib/icons/lucide.json";
import { ICON_NAMES, ICON_SETS } from "../../src/lib/icons/names";
import phosphor from "../../src/lib/icons/phosphor.json";
import pixelarticons from "../../src/lib/icons/pixelarticons.json";

const packs = { pixelarticons, lucide, phosphor, hugeicons };

test("draws every icon in every set", () => {
  for (const set of ICON_SETS) {
    const pack = Object.entries(packs[set]);
    expect(pack.map(([name]) => name)).toEqual([...ICON_NAMES]);
    for (const [, { size, shapes }] of pack) {
      expect(size).toBeGreaterThan(0);
      expect(shapes.length).toBeGreaterThan(0);
    }
  }
});

const icons = (val: unknown) =>
  lookSchema.safeParse({ icons: val }).success;

test("takes a known set or none", () => {
  expect(icons("lucide")).toBe(true);
  expect(icons("")).toBe(true);
  expect(icons("clipart")).toBe(false);
});
