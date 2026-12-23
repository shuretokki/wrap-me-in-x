import { expect, test } from "@playwright/test";
import type { Locator } from "@playwright/test";
import { openTab } from "./tabs";

const GRID = 8;

function sampleTones(target: Locator) {
  return target.evaluateAll(
    (nodes: Array<HTMLCanvasElement | HTMLImageElement>, grid) =>
      nodes.map((el) => {
        const w =
          "naturalWidth" in el ? el.naturalWidth : el.width;
        const h =
          "naturalHeight" in el ? el.naturalHeight : el.height;
        const side = Math.min(w, h);
        const buf = document.createElement("canvas");
        buf.width = buf.height = grid;
        const ctx = buf.getContext("2d");
        const x = (w - side) / 2;
        const y = (h - side) / 2;
        ctx?.drawImage(el, x, y, side, side, 0, 0, grid, grid);
        const px = ctx?.getImageData(0, 0, grid, grid).data ?? [];
        return Array.from(px).filter((_, i) => i % 4 === 0);
      }),
    GRID,
  );
}

function center(tones: Array<number>) {
  const mean =
    tones.reduce((sum, n) => sum + n, 0) / tones.length;
  return tones.map((n) => n - mean);
}

function dot(u: Array<number>, v: Array<number>) {
  return u.reduce((sum, n, i) => sum + n * (v[i] ?? 0), 0);
}

function correlate(a: Array<number>, b: Array<number>) {
  const [p, q] = [center(a), center(b)];
  return dot(p, q) / Math.sqrt(dot(p, p) * dot(q, q));
}

test("prints each picture on its own canvas", async ({
  page,
}) => {
  await page.emulateMedia({
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  await page.goto("/");
  await openTab(page, "Media");
  await page.locator(".art").last().scrollIntoViewIfNeeded();
  const prints = page.locator(".art canvas[data-printed]");
  await expect(prints).toHaveCount(3, { timeout: 20_000 });
  const pictures = await sampleTones(page.locator(".art img"));
  const drawn = await sampleTones(prints);
  const closest = drawn.map((tones) => {
    const scores = pictures.map((img) => correlate(tones, img));
    return scores.indexOf(Math.max(...scores));
  });
  expect(closest).toEqual([0, 1, 2]);
});
