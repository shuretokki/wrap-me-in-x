import { expect, test } from "@playwright/test";
import type { Locator } from "@playwright/test";

function countMoves(view: Locator) {
  return view.evaluate(
    (el) => el.getAnimations({ subtree: true }).length,
  );
}

test("opens a picture from Media and returns to it", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.locator("main canvas[data-printed]").first(),
  ).toBeAttached({ timeout: 20_000 });
  await page.getByRole("tab", { name: "Media" }).click();
  const trigger = page.getByRole("button", {
    name: "Open air-watch",
  });
  await trigger.click();
  const view = page.getByRole("dialog", { name: "air-watch" });
  await expect(view).toHaveCSS("opacity", "1");
  await expect.poll(() => countMoves(view)).toBe(0);
  await page.keyboard.press("Escape");
  await expect(view).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("lands a title on its thumbnail without a jump", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.locator("main canvas[data-printed]").first(),
  ).toBeAttached({ timeout: 20_000 });
  const post = page.getByRole("article").filter({
    has: page.getByRole("button", { name: "Open air-watch" }),
  });
  await post.scrollIntoViewIfNeeded();
  await post
    .getByRole("button", { name: "Open air-watch" })
    .click();
  const view = page.getByRole("dialog", { name: "air-watch" });
  await expect.poll(() => countMoves(view)).toBe(0);
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    const dialog = document.querySelector("dialog");
    if (dialog === null) {
      return;
    }
    const close = dialog.close.bind(dialog);
    dialog.close = () => {
      const { top, height } =
        dialog.querySelector("h2")?.getBoundingClientRect() ??
        new DOMRect();
      dialog.dataset["last"] = JSON.stringify([top, height]);
      close();
    };
  });
  await page.keyboard.press("Escape");
  const dialog = page.locator("dialog");
  await expect(dialog).toHaveAttribute("data-last", /./);
  const [top = 0, height = 0] = await dialog.evaluate(
    (el) =>
      (el.dataset["last"] ?? "").match(/[\d.]+/g)?.map(Number) ??
      [],
  );
  const box = await post
    .getByRole("heading", { name: "air-watch" })
    .boundingBox();
  expect(Math.abs(top - (box?.y ?? 0))).toBeLessThan(1);
  expect(Math.abs(height - (box?.height ?? 0))).toBeLessThan(1);
});

test("keeps a half covered picture below our tabs", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.locator("main canvas[data-printed]").first(),
  ).toBeAttached({ timeout: 20_000 });
  const trigger = page.getByRole("button", {
    name: "Open lily-pond",
  });
  await trigger.evaluate((el) => {
    const { top, height } = el.getBoundingClientRect();
    window.scrollBy(0, top + height / 3);
    el.focus({ preventScroll: true });
    const dialog = document.querySelector("dialog");
    const close = dialog?.close.bind(dialog);
    if (dialog === null) {
      return;
    }
    dialog.close = () => {
      const tops = Array.from(
        dialog.querySelectorAll(".window"),
        (box) => box.getBoundingClientRect().top,
      );
      dialog.dataset["last"] = String(Math.max(...tops));
      close?.();
    };
  });
  await page.keyboard.press("Enter");
  const dialog = page.locator("dialog");
  await expect(dialog).toHaveCSS("opacity", "1");
  await page.waitForTimeout(700);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  const bottom = await page
    .getByRole("tablist")
    .evaluate(
      (el) =>
        el.parentElement?.getBoundingClientRect().bottom ?? 0,
    );
  const last = await dialog.evaluate((el) =>
    Number(el.dataset["last"]),
  );
  expect(Math.abs(last - bottom)).toBeLessThan(1);
});

test("moves only finished layers while a picture opens", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const play = Element.prototype.animate;
    Element.prototype.animate = function (frames, timing) {
      const names = Object.values(frames ?? {}).flatMap((frame) =>
        Object.keys(frame ?? {}),
      );
      const { dataset } = document.documentElement;
      dataset["moved"] =
        `${dataset["moved"] ?? ""} ${names.join(" ")}`;
      return play.call(this, frames, timing);
    };
  });
  await page.goto("/");
  await expect(
    page.locator("main canvas[data-printed]").first(),
  ).toBeAttached({ timeout: 20_000 });
  await page
    .getByRole("button", { name: "Open lily-pond" })
    .click();
  const html = page.locator("html");
  await expect(html).toHaveAttribute(
    "data-moved",
    /(?:transform.*){4}/,
  );
  const held = await page
    .locator("dialog canvas")
    .evaluate(async (el: HTMLCanvasElement) => {
      const first = el.toDataURL();
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      return first === el.toDataURL();
    });
  expect(held).toBe(true);
  await expect(html).toHaveAttribute(
    "data-moved",
    /^(?: (?:transform|opacity|offset))+$/,
  );
});
