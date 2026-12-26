import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openSection } from "./studio-settings";

test.beforeEach(async ({ page }, info) => {
  test.skip(
    info.project.name !== "desktop",
    "Backgrounds show only beside a page on wide screens.",
  );
  await page.goto("http://127.0.0.1:4175/");
  await expect(preview(page).locator("#profile-name")).toBeVisible();
});

const preview = (page: Page) => page.frameLocator("iframe");
const group = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });

test("draws every background and keeps pictures drawn", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await openSection(page, "Look", "Background");
  const names = ["Noise", "Warp", "Dots", "Waves", "Ripple", "Swirl"];
  const drawn = preview(page).locator("canvas.background[data-drawn]");
  await expect(drawn).toHaveCount(1);
  await drawn.evaluate((el) => (el.dataset["seen"] = ""));
  for (const name of [...names.slice(1), "Noise"]) {
    await group(page, "Background")
      .getByText(name, { exact: true })
      .click();
    const fresh = preview(page).locator(
      "canvas.background[data-drawn]:not([data-seen])",
    );
    await expect(fresh).toHaveCount(1);
    const colors = await fresh.evaluate((el: HTMLCanvasElement) => {
      el.dataset["seen"] = "";
      const { data } = el
        .getContext("2d")!
        .getImageData(0, 0, el.width, el.height);
      return new Set(new Uint32Array(data.buffer)).size;
    });
    expect(colors, name).toBeGreaterThan(1);
  }
  await group(page, "Background")
    .getByText("None", { exact: true })
    .click();
  await expect(preview(page).locator(".background")).toHaveCount(0);
  await expect(
    preview(page).locator(".banner canvas[data-printed]"),
  ).toHaveCount(1);
});

test("changes a footer and hides it", async ({ page }) => {
  await openSection(page, "Profile", "Footer");
  const footer = preview(page).locator("footer");
  await page.locator('[data-field="footer-title"]').fill("Say hi");
  await expect(footer.locator(".title")).toHaveText("Say hi");
  await page.locator('[data-field="footer-text"]').fill("");
  await expect(footer.locator(".text")).toHaveCount(0);
  await group(page, "Footer")
    .getByText("None", { exact: true })
    .click();
  await expect(footer.locator(".scene")).toHaveCount(0);
  await page.locator('[data-field="footer"]').uncheck();
  await expect(footer).toHaveCount(0);
  await expect(preview(page).locator("#profile-name")).toBeVisible();
});

test("keeps a background running while somebody types", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  const drawn = preview(page).locator("canvas.background[data-drawn]");
  await expect(drawn).toHaveCount(1);
  await drawn.evaluate((el: HTMLCanvasElement) => {
    el.getContext = () => {
      el.dataset["starts"] = "again";
      return null;
    };
  });
  await openSection(page, "Profile", "Name and bio");
  await page.locator('[data-field="bio"]').fill("Paints boats.");
  await expect(preview(page).locator(".bio")).toHaveText(
    "Paints boats.",
  );
  await expect(drawn).not.toHaveAttribute("data-starts");
});

test("shows plain pictures, footer included, without a shader", async ({
  page,
}) => {
  await openSection(page, "Look", "Picture effect");
  await group(page, "Picture effect")
    .getByText("None", { exact: true })
    .click();
  await expect(preview(page).locator("footer .scene img")).toHaveCSS(
    "opacity",
    "1",
  );
});

test("changes every icon of a page at once", async ({ page }) => {
  await openSection(page, "Look", "Icons");
  const pin = preview(page).locator(".place svg");
  await expect(pin.locator("circle")).toHaveCount(0);
  const box = group(page, "Icons");
  await box.getByText("Lucide", { exact: true }).click();
  await expect(pin.locator("circle")).toHaveCount(1);
  await box.getByText("Phosphor", { exact: true }).click();
  await expect(pin).toHaveAttribute("viewBox", "0 0 256 256");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(pin.locator("circle")).toHaveCount(1);
});

test("edits button colour in Colours and motion in Page", async ({
  page,
}) => {
  await openSection(page, "Look", "Colours");
  const box = group(page, "Colours").getByRole("group", {
    name: "Button colour",
  });
  const face = preview(page).locator(".action .face");
  const prior = await face.evaluate(
    (el) => getComputedStyle(el).backgroundColor,
  );
  await box.getByText("Accent", { exact: true }).click();
  await expect(face).not.toHaveCSS("background-color", prior);
  await openSection(page, "Look", "Page");
  await group(page, "Page")
    .getByRole("checkbox", { name: "Start with motion" })
    .uncheck();
  await expect(preview(page).locator("html")).not.toHaveAttribute(
    "data-motion",
  );
});
