import { expect, test } from "@playwright/test";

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
  await expect(view).toHaveCSS("clip-path", "none");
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
  await expect(view).toHaveCSS("clip-path", "none");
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
    const tabs = document.querySelector("[role=tablist]");
    const { top, height } = el.getBoundingClientRect();
    const bars = tabs?.getBoundingClientRect().height ?? 0;
    const bar = document.querySelector("header")?.offsetHeight;
    window.scrollBy(0, top - bars - (bar ?? 0) + height / 3);
    el.focus({ preventScroll: true });
    const dialog = document.querySelector("dialog");
    const show = dialog?.showModal.bind(dialog);
    const close = dialog?.close.bind(dialog);
    const cut = () =>
      Math.min(
        ...Array.from(
          dialog?.style.clipPath.matchAll(
            /(?:px|\)) ([\d.]+)px/g,
          ) ?? [],
          ([, y]) => Number(y),
        ),
      );
    if (dialog === null) {
      return;
    }
    dialog.showModal = () => {
      show?.();
      queueMicrotask(() => {
        dialog.dataset["first"] = String(cut());
      });
    };
    dialog.close = () => {
      dialog.dataset["last"] = String(cut());
      close?.();
    };
  });
  await page.keyboard.press("Enter");
  const dialog = page.locator("dialog");
  await expect(dialog).toHaveCSS("clip-path", "none");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  const tabs = await page.getByRole("tablist").boundingBox();
  const bottom = (tabs?.y ?? 0) + (tabs?.height ?? 0);
  for (const name of ["first", "last"]) {
    const cut = await dialog.evaluate(
      (el, key) => Number(el.dataset[key]),
      name,
    );
    expect(Math.abs(cut - bottom)).toBeLessThan(1);
  }
});
