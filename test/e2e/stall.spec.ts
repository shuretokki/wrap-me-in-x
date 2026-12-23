import { expect, test } from "@playwright/test";

test("resumes shimmer after a short stall", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.locator("main canvas[data-printed]").first(),
  ).toBeAttached({
    timeout: 20_000,
  });
  await page.evaluate(async () => {
    for (let n = 0; n < 6; n++) {
      const end = performance.now() + 150;
      while (performance.now() < end) {
        performance.now();
      }
      await new Promise(requestAnimationFrame);
    }
  });
  const frame = () =>
    page
      .locator("main canvas[data-printed]")
      .first()
      .evaluate((el: HTMLCanvasElement) => el.toDataURL());
  const stalled = await frame();
  await expect.poll(frame, { timeout: 20_000 }).not.toBe(stalled);
});

test("holds a picture through a stall without a jump", async ({
  page,
}) => {
  await page.goto("/");
  const print = page.locator(".banner canvas[data-printed]");
  await expect(print).toBeAttached({ timeout: 20_000 });
  await page.waitForTimeout(500);
  const worst = await print.evaluate(
    async (el: HTMLCanvasElement) => {
      const ctx = el.getContext("2d");
      const read = () =>
        ctx?.getImageData(0, 0, el.width, el.height).data ?? [];
      let last = read();
      let most = 0;
      for (let n = 0; n < 40; n++) {
        const end = performance.now() + (n < 6 ? 140 : 0);
        while (performance.now() < end) {
          performance.now();
        }
        await new Promise(requestAnimationFrame);
        const next = read();
        let moved = 0;
        for (let i = 0; i < next.length; i += 4) {
          moved += Number(next[i] !== last[i]);
        }
        most = Math.max(most, (moved * 4) / next.length);
        last = next;
      }
      return most;
    },
  );
  expect(worst).toBeLessThan(0.1);
});
