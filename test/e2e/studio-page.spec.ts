import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import {
  openSection,
  openWork,
  openWorkList,
  sectionRows,
  settingsTab,
  workRows,
} from "./studio-settings";

const PICTURE = fileURLToPath(
  new URL("../../static/media/banner.webp", import.meta.url),
);

test.beforeEach(async ({ page }, info) => {
  test.skip(
    info.project.name !== "desktop",
    "Uses wide preview fixtures.",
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

test("repaints a mini avatar without sampling its image again", async ({
  page,
}) => {
  const avatar = preview(page).locator("article > canvas").first();
  const pixels = () =>
    avatar.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  const blank = await avatar.evaluate((src: HTMLCanvasElement) => {
    const el = document.createElement("canvas");
    el.width = src.width;
    el.height = src.height;
    return el.toDataURL();
  });
  await expect.poll(pixels).not.toBe(blank);
  await avatar.evaluate((el: HTMLCanvasElement) => {
    const ctx = el.getContext("2d");
    if (ctx === null) {
      throw new Error("Missing avatar context");
    }
    const read = ctx.getImageData.bind(ctx);
    const fill = ctx.fillRect.bind(ctx);
    ctx.getImageData = (...args) => {
      el.dataset["sampled"] = "yes";
      return read(...args);
    };
    ctx.fillRect = (...args) => {
      el.dataset["painted"] = "yes";
      fill(...args);
    };
  });
  const prior = await pixels();
  await openSection(page, "Profile", "Name and bio");
  await page.locator('[data-field="bio"]').fill("Paints boats.");
  await expect(preview(page).locator(".bio")).toHaveText(
    "Paints boats.",
  );
  await expect(avatar).not.toHaveAttribute("data-painted");
  await expect(avatar).not.toHaveAttribute("data-sampled");
  expect(await pixels()).toBe(prior);
  await open(page, "Dark theme");
  await expect.poll(pixels).not.toBe(prior);
  await expect(avatar).toHaveAttribute("data-painted", "yes");
  await expect(avatar).not.toHaveAttribute("data-sampled");
});

test("releases a picture viewer when preview layout changes", async ({
  page,
}) => {
  const view = preview(page);
  await expect(view.locator("html")).toHaveClass(/lenis/);
  await open(page, "Use as a visitor");
  await view.getByRole("button", { name: "Open air-watch" }).click();
  const modal = view.getByRole("dialog", { name: "air-watch" });
  await expect(modal).toHaveCSS("opacity", "1");
  await expect(view.locator("html")).toHaveClass(/lenis-stopped/);
  await open(page, "Use as a visitor");
  await openSection(page, "Look", "Page");
  await expect(modal).toBeVisible();
  await pick(page, "Page", "Tabs only");
  await expect(modal).toHaveCount(0);
  await expect(view.locator("html")).not.toHaveClass(/lenis-stopped/);
  await expect(
    view.locator("main canvas[data-printed]").first(),
  ).toBeVisible();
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
  await openSection(page, "Look", "Background");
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
  await openSection(page, "Look", "Picture effect");
  const banner = preview(page).locator(".banner");
  await expect(banner.getByRole("button")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await pick(page, "Picture effect", "Original");
  await expect(banner.getByRole("button")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(preview(page).locator("article canvas")).toHaveCount(0);
  await group(page, "Picture effect").getByRole("checkbox").uncheck();
  await expect(banner.getByRole("button")).toHaveCount(0);
  await expect(banner.locator("img")).toBeVisible();
});

test("names fonts and picks a pair or each one", async ({ page }) => {
  await openSection(page, "Look", "Fonts");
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

test("changes, renames and hides a main button", async ({ page }) => {
  const button = preview(page).locator(".action a");
  await openSection(page, "Profile", "Links and button");
  await page.locator('[data-field="action-text"]').fill("Hire me");
  await expect(button).toHaveAccessibleName(/Hire me/);
  await openSection(page, "Look", "Shape");
  await pick(page, "Shape", "Round");
  await expect(button.locator(".face")).toHaveCSS("clip-path", /round/);
  await openSection(page, "Profile", "Links and button");
  await page.locator('[data-field="action"]').uncheck();
  await expect(button).toHaveCount(0);
});

test("shapes buttons, menus and pictures together", async ({
  page,
}) => {
  await openSection(page, "Look", "Shape");
  await pick(page, "Shape", "Round");
  const site = preview(page);
  await site.getByRole("button", { name: "Settings" }).click();
  for (const part of [
    ".action .face",
    "#profile-settings",
    ".avatar",
    ".avatar .picture",
    "article canvas",
    "article .art",
  ]) {
    await expect(site.locator(part).first()).toHaveCSS(
      "clip-path",
      /round/,
    );
  }
  await page.keyboard.press("Escape");
  const follow = site.locator(".action a");
  await follow.focus();
  const ring = follow.locator(".face").evaluate((el) => {
    const css = getComputedStyle(el, "::after");
    return [css.clipPath, css.boxShadow];
  });
  expect((await ring)[0]).toBe("none");
  expect((await ring)[1]).toMatch(/inset/);
});

test("gives every footer picture one box", async ({ page }) => {
  const scene = preview(page).locator("footer .scene");
  const size = () =>
    scene.evaluate((el) => [el.clientWidth, el.clientHeight]);
  const before = await size();
  await openSection(page, "Profile", "Footer");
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
  await openWorkList(page);
  const remove = page.getByRole("button", { name: "Remove post" });
  const count = await preview(page).locator("article").count();
  for (let i = 0; i < count; i++) {
    await openWork(page, { post: 0 });
    await remove.click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Remove post", exact: true })
      .click();
  }
  const note = preview(page).getByText("Nothing here yet");
  await expect(note).toBeVisible();
  await settingsTab(page, "Profile").click();
  await expect(sectionRows(page, "Profile")).toBeVisible();
  await note.click();
  await expect(
    page.getByText("Add your first piece of work."),
  ).toBeVisible();
});

test("steps through one project, then to another in place", async ({
  page,
}) => {
  await openWork(page, { section: "Media" });
  const files = page.locator("input[type=file][multiple]");
  await files.setInputFiles([PICTURE, PICTURE]);
  await expect(
    page.locator('ul[aria-label="Pictures"] > li'),
  ).toHaveCount(3);
  await openWork(page);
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

test("draws one picture in its own way", async ({ page }) => {
  const banner = preview(page).locator(".banner");
  await expect(banner.locator("canvas")).toHaveCount(1);
  await openSection(page, "Profile", "Pictures");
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
  await openWork(page);
  const icon = page
    .getByRole("button", { name: "Remove post" })
    .locator("svg");
  expect((await icon.boundingBox())?.width).toBe(16);
});

test("asks before removing a post", async ({ page }) => {
  await openWorkList(page);
  const posts = workRows(page).getByRole("listitem");
  const count = await posts.count();
  await openWork(page);
  const remove = page.getByRole("button", { name: "Remove post" });
  await remove.click();
  const keep = page.getByRole("dialog").getByRole("button", {
    name: "Keep post",
    exact: true,
  });
  await expect(keep).toBeFocused();
  await keep.click();
  await expect(remove).toBeFocused();
  await openWorkList(page);
  await expect(posts).toHaveCount(count);
  await openWork(page);
  await remove.click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Remove post", exact: true })
    .click();
  await expect(posts).toHaveCount(count - 1);
});

test("never freezes on a mistake that a switch hides", async ({
  page,
}) => {
  await openSection(page, "Profile", "Links and button");
  const box = group(page, "Links and button");
  await page.locator('[data-field="action-url"]').fill("https://");
  await expect(page.getByText("1 to fix")).toBeVisible();
  await box.getByRole("checkbox").uncheck();
  await expect(page.getByText("1 to fix")).toHaveCount(0);
  await expect(preview(page).locator(".action a")).toHaveCount(0);
});

test("keeps picture boxes one size and opens Look at once", async ({
  page,
}) => {
  await openSection(page, "Profile", "Footer");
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
  await settingsTab(page, "Look").click();
  await expect(sectionRows(page, "Look")).toBeVisible();
  await expect(page.locator(".panel canvas")).toHaveCount(0);
});
