import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { openWork, openWorkList, workRows } from "./studio-settings";

test.beforeEach(async ({ page }, info) => {
  test.skip(
    !["desktop", "narrow-touch"].includes(info.project.name),
    "One mouse and one finger cover dragging.",
  );
  await page.goto("http://127.0.0.1:4175/");
  await expect(preview(page).locator("#profile-name")).toBeVisible();
  await openWorkList(page);
});

const preview = (page: Page) => page.frameLocator("iframe");
const posts = (page: Page) => workRows(page).getByRole("listitem");
const handle = (page: Page, i: number) =>
  posts(page)
    .nth(i)
    .getByRole("button", { name: /^Reorder / });
const titles = (page: Page) =>
  preview(page).locator("article h2").allTextContents();

async function middle(el: Locator) {
  const box = await el.boundingBox();
  return {
    x: (box?.x ?? 0) + (box?.width ?? 0) / 2,
    y: (box?.y ?? 0) + (box?.height ?? 0) / 2,
  };
}

test("moves a post by dragging its handle", async ({ page }, info) => {
  const [first, second, ...rest] = await titles(page);
  const from = await middle(handle(page, 0));
  const to = await middle(handle(page, 1));
  const steps = [0.3, 0.6, 1, 1.1].map((share) => ({
    x: from.x,
    y: from.y + (to.y - from.y) * share,
  }));
  if (info.project.name === "desktop") {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (const { x, y } of steps) {
      await page.mouse.move(x, y, { steps: 4 });
    }
    await page.waitForTimeout(400);
    await page.mouse.up();
  } else {
    const touch = await page.context().newCDPSession(page);
    const send = (
      type: "touchStart" | "touchMove" | "touchEnd",
      touchPoints: Array<{ x: number; y: number }>,
    ) => touch.send("Input.dispatchTouchEvent", { type, touchPoints });
    await send("touchStart", [from]);
    await page.waitForTimeout(400);
    for (const point of steps) {
      await send("touchMove", [point]);
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(400);
    await send("touchEnd", []);
  }
  await expect
    .poll(() => titles(page))
    .toEqual([second, first, ...rest]);
  await openWork(page, { post: 1 });
  const title = page.getByRole("textbox", { name: "Title" });
  await expect(title).toHaveValue(first ?? "");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(title).toHaveValue(first ?? "");
  await expect
    .poll(() => titles(page))
    .toEqual([first, second, ...rest]);
});

test("moves a post with a keyboard and removes a chosen one", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "Phones have no keys.");
  const [first, second, ...rest] = await titles(page);
  await handle(page, 0).focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  await expect
    .poll(() => titles(page))
    .toEqual([second, first, ...rest]);
  await expect(handle(page, 1)).toBeFocused();
  await openWork(page, { post: 0 });
  await page.getByRole("button", { name: "Remove post" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Remove post", exact: true })
    .click();
  await expect.poll(() => titles(page)).toEqual([first, ...rest]);
});

test("scrolls Work when a swipe starts on a post", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "narrow-touch",
    "Uses a touch swipe.",
  );
  await page.setViewportSize({ width: 390, height: 430 });
  const rows = workRows(page).locator("[data-settings-post]");
  const labels = () =>
    rows.evaluateAll((els) =>
      els.map((el) => el.getAttribute("aria-label")),
    );
  const before = await labels();
  const from = await middle(rows.first());
  const touch = await page.context().newCDPSession(page);
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [from],
  });
  for (const dy of [15, 35, 60, 85]) {
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: from.x, y: from.y - dy }],
    });
  }
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  const panel = workRows(page).locator("..");
  await expect
    .poll(() => panel.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  expect(await labels()).toEqual(before);
});

test("moves a picture two places and keeps its row alive", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "Phones have no keys.");
  await openWork(page, { section: "Media" });
  const row = page.locator('ul[aria-label="Pictures"] > li');
  const files = page.locator("input[type=file][multiple]");
  await files.setInputFiles(
    ["banner", "avatar"].map((name) =>
      fileURLToPath(
        new URL(`../../static/media/${name}.webp`, import.meta.url),
      ),
    ),
  );
  await expect(row).toHaveCount(3);
  const sources = () =>
    row
      .locator("img")
      .evaluateAll((els) => els.map((el) => el.getAttribute("src")));
  const [a, b, c] = await sources();
  await row.nth(0).focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect.poll(sources).toEqual([b, c, a]);
  await page.keyboard.press("Space");
  await expect(row.nth(2)).toBeFocused();
  await row.nth(1).getByRole("button").first().click();
  await row.nth(1).getByTitle("Remove").click();
  await expect.poll(sources).toEqual([b, a]);
});

test("frames a chosen post below our tabs", async ({ page }) => {
  await page.getByRole("button", { name: "Close settings" }).click();
  const post = preview(page).locator("article").first();
  await post.evaluate((el) =>
    window.scrollBy({
      top: el.getBoundingClientRect().top + 40,
      behavior: "instant",
    }),
  );
  await post.locator(".text").click();
  const frame = preview(page).locator("[data-frame]");
  await expect(frame).toBeVisible();
  const [top, tabs] = await Promise.all([
    frame.evaluate((el) => el.getBoundingClientRect().top),
    preview(page)
      .getByRole("tablist")
      .evaluate((el) => el.getBoundingClientRect().bottom),
  ]);
  expect(top).toBeGreaterThanOrEqual(tabs - 1);
});

test("opens a pinned post's fields from preview", async ({ page }) => {
  const [first, second, third] = await titles(page);
  const title = page.getByLabel("Title", { exact: true });
  await openWork(page, { post: 2 });
  await page.getByLabel("Pin to top").check();
  await openWork(page, { section: "Details" });
  await page.getByLabel("My role").fill("Design and code");
  await page.getByLabel("Result", { exact: true }).fill("Back in use");
  await expect.poll(() => titles(page)).toEqual([third, first, second]);
  await openWorkList(page);
  await expect(
    posts(page)
      .nth(2)
      .getByRole("button", {
        name: third ?? "",
        exact: true,
      }),
  ).toHaveAccessibleDescription(/Pinned/);
  await openWork(page, { post: 0 });
  await expect(title).toHaveValue(first ?? "");

  await page.getByRole("button", { name: "Close settings" }).click();
  const top = preview(page).getByRole("article").first();
  await top.getByText("Pinned", { exact: true }).click();
  await expect(title).toHaveValue(third ?? "");
  await page.getByLabel("Pin to top").uncheck();
  await openWork(page, { section: "Details" });
  const role = page.getByLabel("My role");
  await expect(role).toHaveValue("Design and code");
  await expect(page.getByLabel("Result", { exact: true })).toHaveValue(
    "Back in use",
  );
  await expect.poll(() => titles(page)).toEqual([first, second, third]);
});
