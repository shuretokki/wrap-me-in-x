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
  await pick(page, "Fonts", "Geist Pixel");
  const name = preview(page).locator("#profile-name");
  await expect(name).toHaveCSS("font-family", /Geist Pixel/);
  await expect(preview(page).locator(".bio")).toHaveCSS(
    "font-family",
    /Hanken Grotesk/,
  );
  await group(page, "Fonts").getByText("Custom fonts").click();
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
  await box.getByText("Custom colours").click();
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

test("gives every footer picture one box", async ({ page }) => {
  const scene = preview(page).locator("footer .scene");
  const size = () =>
    scene.evaluate((el) => [el.clientWidth, el.clientHeight]);
  const before = await size();
  await pick(page, "Footer", "Custom");
  const box = group(page, "Footer");
  const tall = await page.evaluate(() => {
    const el = document.createElement("canvas");
    el.width = 200;
    el.height = 400;
    el.getContext("2d")?.fillRect(50, 100, 100, 300);
    return el.toDataURL("image/png").split(",")[1] ?? "";
  });
  for (const shape of ["Whole", "Fill"]) {
    await box.locator("input[type=file]").setInputFiles({
      name: "tall.png",
      mimeType: "image/png",
      buffer: Buffer.from(tall, "base64"),
    });
    await box.getByText(shape, { exact: true }).click();
    await box.getByRole("button", { name: "Use picture" }).click();
    await expect(scene.locator("img")).toBeAttached();
    await expect.poll(size).toEqual(before);
  }
});

test("says when a page has no work", async ({ page }) => {
  await open(page, "Work");
  const remove = page
    .locator('ul[aria-label="Posts"]')
    .getByTitle("Remove");
  const count = await preview(page).locator("article").count();
  for (let i = 0; i < count; i++) {
    await remove.click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Remove", exact: true })
      .click();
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

test("closes a colour picker from outside or with Escape", async ({
  page,
}) => {
  await open(page, "Look");
  const box = group(page, "Colours");
  await box.getByText("Custom colours").click();
  const row = box.locator("summary", { hasText: "Accent" }).first();
  const picker = box.getByLabel("color picker").first();
  await row.click();
  await expect(picker).toBeVisible();
  await group(page, "Fonts").getByRole("heading").first().click();
  await expect(picker).toHaveCount(0);
  await row.click();
  await page.keyboard.press("Escape");
  await expect(picker).toHaveCount(0);
  await expect(row).toBeFocused();
});

test("draws one picture in its own way", async ({ page }) => {
  const banner = preview(page).locator(".banner");
  await expect(banner.locator("canvas")).toHaveCount(1);
  await group(page, "Pictures")
    .getByRole("group", { name: "Shader" })
    .last()
    .getByText("Original")
    .click();
  await expect(banner.locator("canvas")).toHaveCount(0);
  await expect(
    preview(page).locator(".avatar canvas").first(),
  ).toBeAttached();
});

test("draws small remove icons", async ({ page }) => {
  await open(page, "Work");
  const icon = page.locator('button[title="Remove"] svg').first();
  expect((await icon.boundingBox())?.width).toBe(16);
});

test("asks before removing a post", async ({ page }) => {
  await open(page, "Work");
  const posts = page.locator('ul[aria-label="Posts"] > li');
  const count = await posts.count();
  await posts.getByTitle("Remove").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Keep", exact: true })
    .click();
  await expect(posts).toHaveCount(count);
  await posts.getByTitle("Remove").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Remove", exact: true })
    .click();
  await expect(posts).toHaveCount(count - 1);
});

test("never freezes on a mistake that a switch hides", async ({
  page,
}) => {
  const box = group(page, "Footer");
  await box.getByRole("button", { name: "Add link" }).click();
  await expect(page.getByText("1 to fix")).toBeVisible();
  await box.getByRole("checkbox").uncheck();
  await expect(page.getByText("1 to fix")).toHaveCount(0);
  await expect(preview(page).locator("footer")).toHaveCount(0);
});

test("lists footer links by their site", async ({ page }) => {
  await group(page, "Footer")
    .getByRole("button", { name: "Add link" })
    .click();
  const address = page.locator('[data-field="social-0"]');
  await address.fill("instagram.com/robin");
  await address.blur();
  await expect(
    preview(page).locator("footer").getByRole("link", {
      name: "Instagram",
    }),
  ).toHaveAttribute("href", "https://instagram.com/robin");
});

test("keeps picture boxes one size and opens Look at once", async ({
  page,
}) => {
  await pick(page, "Footer", "Custom");
  const box = group(page, "Footer").locator(".tile");
  const before = await box.boundingBox();
  await group(page, "Footer")
    .locator("input[type=file]")
    .setInputFiles(PICTURE);
  await page.getByRole("button", { name: "Use picture" }).click();
  await expect(box.locator("img")).toBeVisible();
  const after = await box.boundingBox();
  expect(after?.height).toBe(before?.height);
  expect(after?.width).toBe(before?.width);
  await open(page, "Look");
  await expect(page.locator(".panel canvas")).toHaveCount(0);
});

test("survives a main link that is only half typed", async ({
  page,
}) => {
  await page.locator('[data-field="url"]').fill("https://");
  await expect(page.getByText("1 to fix")).toBeVisible();
  await page.locator('[data-field="url"]').fill("https://x.com/robin");
  await expect(page.getByText("Say hi on X")).toBeVisible();
});

test("adds several contacts from one menu", async ({ page }) => {
  const box = page.getByRole("group", { name: "Contact" });
  const field = (i: number) =>
    page.locator(`[data-field="contact-${i}"]`);
  const add = async (name: string) => {
    await box.getByRole("button", { name: "Add contact" }).click();
    await box.getByRole("button", { name, exact: true }).click();
  };
  const buttons = preview(page).locator("footer .key");
  await add("WhatsApp");
  await box.getByLabel("Code").selectOption("ID");
  await field(0).fill("0812 3456 7890");
  await expect(field(0)).toHaveValue(/^812/);
  await expect(buttons.first()).toHaveAttribute(
    "href",
    "https://wa.me/6281234567890",
  );
  await box.getByLabel("Code").selectOption("SG");
  await field(0).fill("+44 20 7946 0958");
  await expect(box.getByLabel("Code")).toHaveValue("GB");
  await add("Link");
  await field(1).fill("https://cal.com/robin");
  await expect(field(1)).toHaveValue("cal.com/robin");
  await add("Email");
  await field(2).fill("6robin@example.com");
  await expect(field(2)).toHaveAttribute("type", "email");
  await expect(buttons).toHaveCount(3);
  await box.getByRole("button", { name: "Remove contact 1" }).click();
  await expect(buttons).toHaveCount(2);
  await open(page, "Undo");
  await expect(box.getByLabel("Code")).toHaveValue("GB");
});

test("writes a place from a city and a country, or hides it", async ({
  page,
}) => {
  const box = page.getByRole("group", { name: "Location" });
  const place = preview(page).locator(".place");
  await box.getByLabel("City").fill("Surabaya");
  await box.getByLabel("Country").selectOption("Indonesia");
  await expect(place).toHaveText("Surabaya, Indonesia");
  await box.getByLabel("City").fill("");
  await box.getByLabel("Country").selectOption("");
  await expect(place).toHaveCount(0);
  await box.getByRole("button", { name: /^Use / }).click();
  await expect(place).toBeVisible();
  await page.locator('[data-field="since"]').fill("");
  await expect(preview(page).locator(".since")).toHaveCount(0);
});

test("leads from a list of problems to each field", async ({
  page,
}) => {
  await page.locator('[data-field="bio"]').fill("");
  await open(page, "Look");
  const colours = group(page, "Colours");
  await colours.getByText("Custom colours").click();
  await colours.locator("summary", { hasText: "Text" }).first().click();
  await colours.getByLabel("hex").fill("#f2f2f2");
  await colours.getByText("Custom colours").click();
  await page.getByRole("button", { name: /^2 to fix/ }).click();
  await page.getByRole("button", { name: /^Bio/ }).click();
  const bio = page.locator('[data-field="bio"]');
  await expect(bio).toBeFocused();
  await bio.fill("Paints boats.");
  await page.getByRole("button", { name: /^1 to fix/ }).click();
  await page.getByRole("button", { name: /^Light page: text/ }).click();
  await expect(
    page.locator('[data-field="light-text"]'),
  ).toBeInViewport();
  await expect(colours.getByText(/Pick a darker one/)).toBeVisible();
});
