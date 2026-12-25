import { expect, test } from "@playwright/test";
import type { Locator } from "@playwright/test";

const top = (el: Element) => el.getBoundingClientRect().top;

function bounds(el: Element) {
  const { top, right, bottom, left } = el.getBoundingClientRect();
  return { top, right, bottom, left };
}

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

test("places viewer details beside or below its frame", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.locator("main canvas[data-printed]").first(),
  ).toBeAttached({ timeout: 20_000 });
  const post = page.getByRole("article", { name: "air-watch" });
  const title = post.getByRole("heading", { name: "air-watch" });
  const text = post.getByText(/^A tiny rooftop sensor/);
  expect(await title.evaluate(top)).toBeLessThan(
    await text.evaluate(top),
  );
  await expect(post.locator(".art h2")).toHaveCount(0);
  await post.scrollIntoViewIfNeeded();
  await post.getByRole("button", { name: "Open air-watch" }).click();
  const view = page.getByRole("dialog", { name: "air-watch" });
  await expect(view).toHaveCSS("opacity", "1");
  await expect.poll(() => countMoves(view)).toBe(0);
  const frame = await view.locator(".frame").evaluate(bounds);
  const bar = await view
    .getByRole("region", { name: "Picture details" })
    .evaluate(bounds);
  const heading = await view.getByRole("heading").evaluate(top);
  const description = await view
    .getByText(/^A tiny rooftop sensor/)
    .evaluate(top);
  const side = await page.evaluate(
    () =>
      matchMedia("(orientation: landscape) and (height < 30em)")
        .matches,
  );
  if (side) {
    expect(bar.right).toBeLessThanOrEqual(frame.left);
    expect(bar.bottom).toBeGreaterThan(frame.top);
    expect(bar.top).toBeLessThan(frame.bottom);
  } else {
    expect(frame.bottom).toBeLessThanOrEqual(bar.top);
  }
  expect(heading).toBeLessThan(description);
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
        dialog.querySelectorAll(".frame, .window"),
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
      (el) => el.parentElement?.getBoundingClientRect().bottom ?? 0,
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
      dataset["moved"] = `${dataset["moved"] ?? ""} ${names.join(" ")}`;
      return play.call(this, frames, timing);
    };
  });
  await page.goto("/");
  await expect(
    page.locator("main canvas[data-printed]").first(),
  ).toBeAttached({ timeout: 20_000 });
  await page.getByRole("button", { name: "Open lily-pond" }).click();
  const html = page.locator("html");
  await expect(html).toHaveAttribute(
    "data-moved",
    /(?:transform.*){3}/,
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
