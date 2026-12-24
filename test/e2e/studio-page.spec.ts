import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { fileURLToPath } from "node:url";

const PICTURE = fileURLToPath(
  new URL("../../static/media/banner.webp", import.meta.url),
);

test.beforeEach(async ({ page }, info) => {
  test.skip(
    info.project.name !== "desktop",
    "A wide screen shows every group at once.",
  );
  await page.goto("http://127.0.0.1:4175/");
  await expect(preview(page).locator("#profile-name")).toBeVisible();
});

const preview = (page: Page) => page.frameLocator("iframe");
const open = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).first().click();
const group = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const pick = (page: Page, name: string, text: string) =>
  group(page, name).getByText(text, { exact: true }).first().click();

test("keeps both theme buttons in step", async ({ page }) => {
  const studio = page.getByRole("button", { name: "Dark theme" });
  const root = preview(page).locator("html");
  await studio.click();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await open(page, "Use as a visitor");
  await preview(page).getByRole("button", { name: "Settings" }).click();
  await preview(page).getByText("Light Mode").click();
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(studio).toHaveAttribute("aria-pressed", "false");
});

test("opens links of a page in a new tab", async ({
  page,
  context,
}) => {
  await context.route("https://**", (route) =>
    route.fulfill({ body: "Elsewhere" }),
  );
  await open(page, "Use as a visitor");
  const fresh = context.waitForEvent("page");
  await preview(page).locator(".facts a").first().click();
  expect((await fresh).url()).toMatch(/^https:/);
  await expect(preview(page).locator("#profile-name")).toBeVisible();
});

test("shows a background image, alone or under a shader", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await open(page, "Look");
  const box = group(page, "Background");
  await box.locator("input[type=file]").setInputFiles(PICTURE);
  await box.getByRole("button", { name: "Use picture" }).click();
  const image = preview(page).locator(".background img");
  await expect(image).toHaveCSS("opacity", "1");
  await expect(preview(page).locator("canvas.background")).toHaveCount(
    0,
  );
  await pick(page, "Background", "Waves");
  await expect(
    preview(page).locator("canvas.background.overlay[data-drawn]"),
  ).toHaveCount(1);
  await expect(image).toBeVisible();
});

test("starts pictures as originals and stops taps", async ({
  page,
}) => {
  await open(page, "Look");
  const banner = preview(page).locator(".banner");
  await expect(banner.getByRole("button")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await pick(page, "Pictures", "Original");
  await expect(banner.getByRole("button")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(preview(page).locator("article canvas")).toHaveCount(0);
  await group(page, "Pictures").getByRole("checkbox").uncheck();
  await expect(banner.getByRole("button")).toHaveCount(0);
  await expect(banner.locator("img")).toBeVisible();
});

test("names fonts and picks a pair or each one", async ({ page }) => {
  await open(page, "Look");
  await pick(page, "Fonts", "Geist Pixel + Hanken Grotesk");
  const name = preview(page).locator("#profile-name");
  await expect(name).toHaveCSS("font-family", /Geist Pixel/);
  await expect(preview(page).locator(".bio")).toHaveCSS(
    "font-family",
    /Hanken Grotesk/,
  );
  await group(page, "Fonts").getByText("Choose each font").click();
  await group(page, "Fonts")
    .getByRole("group", { name: "Headings", exact: true })
    .getByText("Jersey 10")
    .click();
  await expect(name).toHaveCSS("font-family", /Jersey 10/);
});

test("picks a colour by typing or with arrow keys", async ({
  page,
}) => {
  await open(page, "Look");
  const box = group(page, "Colours");
  await box.getByText("Your own colours").click();
  await box.locator("summary", { hasText: "Accent" }).first().click();
  await box.getByLabel("hex").fill("#7a1f1f");
  const link = preview(page).locator(".facts a").first();
  await expect(link).toHaveCSS("color", "rgb(122, 31, 31)");
  await box.getByRole("slider").last().press("ArrowRight");
  await expect(link).not.toHaveCSS("color", "rgb(122, 31, 31)");
});

test("changes, renames and hides a main button", async ({ page }) => {
  const button = preview(page).locator(".action a");
  await page.locator('[data-field="action-text"]').fill("Hire me");
  await expect(button).toHaveAccessibleName(/Hire me/);
  await open(page, "Look");
  await pick(page, "Buttons", "Round");
  await expect(button.locator(".face")).toHaveCSS("clip-path", /round/);
  await open(page, "Profile");
  await page.locator('[data-field="action"]').uncheck();
  await expect(button).toHaveCount(0);
});

test("keeps a tall footer picture whole", async ({ page }) => {
  await pick(page, "Footer", "Your own");
  const box = group(page, "Footer");
  const tall = await page.evaluate(() => {
    const el = document.createElement("canvas");
    el.width = 200;
    el.height = 400;
    el.getContext("2d")?.fillRect(50, 100, 100, 300);
    return el.toDataURL("image/png").split(",")[1] ?? "";
  });
  await box.locator("input[type=file]").setInputFiles({
    name: "tall.png",
    mimeType: "image/png",
    buffer: Buffer.from(tall, "base64"),
  });
  await box.getByRole("button", { name: "Use picture" }).click();
  const scene = preview(page).locator("footer .scene");
  await expect
    .poll(() =>
      scene.evaluate((el) => el.clientHeight / el.clientWidth),
    )
    .toBeCloseTo(2, 1);
});

test("says when a page has no work", async ({ page }) => {
  await open(page, "Work");
  const remove = page
    .locator('ul[aria-label="Posts"]')
    .getByTitle("Remove");
  const count = await preview(page).locator("article").count();
  for (let i = 0; i < count; i++) {
    await remove.click();
  }
  const note = preview(page).getByText("Nothing here yet");
  await expect(note).toBeVisible();
  await open(page, "Profile");
  await note.click();
  await expect(
    page.getByText("Add your first piece of work."),
  ).toBeVisible();
});

test("steps through one project, then to another in place", async ({
  page,
}) => {
  await open(page, "Work");
  const files = page.locator("input[type=file][multiple]");
  await files.setInputFiles([PICTURE, PICTURE]);
  await expect(
    page.locator('ul[aria-label="Pictures"] > li'),
  ).toHaveCount(3);
  await page
    .locator('[data-field="text"]')
    .fill("One long line about this project. ".repeat(12));
  await open(page, "Use as a visitor");
  await preview(page).locator("article button").first().click();
  const dialog = preview(page).locator("dialog");
  const title = dialog.locator("h2");
  const bar = dialog.getByRole("navigation", { name: "Projects" });
  await expect(bar).toHaveCSS("opacity", "1");
  const first = (await title.textContent()) ?? "";
  const next = dialog.getByRole("button", {
    name: "Next",
    exact: true,
  });
  const spot = await next.boundingBox();
  for (const place of ["2 / 3", "3 / 3", "1 / 3"]) {
    await next.click();
    await expect(bar.locator("p")).toHaveText(place);
    await expect(title).toHaveText(first);
  }
  const forward = bar.getByRole("button", { name: /^Next project/ });
  const place = await forward.boundingBox();
  await forward.click();
  await expect(title).not.toHaveText(first);
  await expect(next).toHaveCount(0);
  expect((await forward.boundingBox())?.y).toBe(place?.y);
  await page.keyboard.press("ArrowUp");
  await expect(title).toHaveText(first);
  expect(await next.boundingBox()).toEqual(spot);
});
