import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import {
  openSection,
  settingsTab,
  tapSection,
} from "./studio-settings";

const preview = (page: Page) => page.frameLocator("iframe");
const card = (page: Page) =>
  page.getByRole("complementary", { name: "Studio settings" });

async function bounds(el: Locator) {
  const rect = await el.boundingBox();
  if (rect === null) {
    throw new Error("Expected a visible element");
  }
  return rect;
}

async function start(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("http://127.0.0.1:4175/");
  await expect(preview(page).locator("#profile-name")).toBeVisible();
}

for (const width of [960, 1024, 1440]) {
  test(`fits settings at ${width} px`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "Uses a fine pointer.");
    await start(page, width);
    const iframe = page.locator("iframe");
    const html = preview(page).locator("html");
    const column = preview(page).locator("main");
    const name = preview(page).locator("#profile-name");
    const frame = preview(page).locator("[data-frame]");

    const closed = await bounds(column);
    await name.hover();
    await expect(name).toHaveCSS("outline-style", "solid");
    await expect(name).toHaveCSS("outline-width", "2px");
    const ink = await name.evaluate(
      (el) => getComputedStyle(el).outlineColor,
    );
    await name.click();
    await expect(card(page).getByRole("heading")).toHaveText(
      "Name and bio",
    );
    await expect(frame).toHaveCSS("outline-style", "dashed");
    await expect(frame).toHaveCSS("outline-width", "3px");
    await expect(frame).toHaveCSS("outline-color", ink);
    expect((await bounds(column)).x).toBe(closed.x);

    const panel = await bounds(card(page));
    expect(panel.width).toBe(380);
    const outer = await bounds(iframe);
    const pageWidth = await html.evaluate((el) => el.clientWidth);
    const clearance = panel.x + panel.width + 20;
    const maxX = outer.x + pageWidth - closed.width;
    expect(closed.x).toBeGreaterThanOrEqual(
      Math.min(clearance, maxX) - 1,
    );
    expect(closed.x + closed.width).toBeLessThanOrEqual(
      outer.x + pageWidth + 1,
    );
    const scene = preview(page).locator(".background").first();
    expect((await bounds(scene)).x).toBe(outer.x);
    expect((await bounds(scene)).width).toBe(pageWidth);

    const phone = page.getByRole("button", { name: "Phone size" });
    await phone.click();
    const narrow = await bounds(iframe);
    expect(narrow.width).toBe(390);
    expect(narrow.x).toBeGreaterThanOrEqual(clearance);
    await card(page)
      .getByRole("button", { name: "Close settings" })
      .click();
    await expect(card(page)).toHaveCount(0);
    expect(await bounds(iframe)).toEqual(narrow);

    await phone.click();
    await page
      .getByRole("button", { name: "Use as a visitor" })
      .click();
    await expect
      .poll(async () => (await bounds(column)).x)
      .toBeCloseTo(outer.x + (pageWidth - closed.width) / 2, 0);
    await expect(frame).toHaveCount(0);
  });
}

test("shows the page end above tabs and card at 390 px", async ({
  page,
}, info) => {
  const touch = info.project.name === "narrow-touch";
  test.skip(
    !touch && info.project.name !== "desktop",
    "Sets its own viewport.",
  );
  await start(page, 390);
  const view = preview(page);
  const footer = view.locator("footer");
  const frame = view.locator("[data-frame]");
  const tabs = page.getByRole("navigation", { name: "Settings" });

  const open = touch ? tapSection : openSection;
  await open(page, "Profile", "Name and bio");
  await expect(frame).toBeVisible();
  expect(await footer.evaluate(() => window.scrollY)).toBe(0);
  await card(page)
    .getByRole("button", { name: "Close settings" })
    .click();
  await expect(card(page)).toHaveCount(0);

  const footerBottom = async () => {
    const { y, height } = await bounds(footer);
    return y + height;
  };
  const scrollToEnd = () =>
    footer.evaluate(() => {
      window.scrollTo({
        top: document.documentElement.scrollHeight,
        behavior: "instant",
      });
    });
  await scrollToEnd();
  await expect
    .poll(footerBottom)
    .toBeLessThanOrEqual((await bounds(tabs)).y + 1);

  await settingsTab(page, "Profile").click();
  const y = await footer.evaluate(() => window.scrollY);
  await open(page, "Profile", "Footer");
  await expect(frame).toHaveCSS("outline-style", "dashed");
  await expect
    .poll(() => footer.evaluate(() => window.scrollY))
    .toBeGreaterThan(y);
  const panelTop = (await bounds(card(page))).y;
  await expect
    .poll(async () => (await bounds(frame)).y)
    .toBeLessThan(panelTop);
  await scrollToEnd();
  await expect.poll(footerBottom).toBeLessThanOrEqual(panelTop + 1);
});
