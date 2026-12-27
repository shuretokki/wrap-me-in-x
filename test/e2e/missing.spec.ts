import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { APP, PAGES } from "./service";

test.use({ javaScriptEnabled: false });

test.beforeEach(async ({ page }, info) => {
  if (info.project.name === "mobile-landscape") {
    await page.setViewportSize({ width: 844, height: 390 });
  }
});

async function expectMissingPageLayout(page: Page) {
  const art = page.locator(".missing-art");
  const title = page.getByRole("heading", { level: 1 });
  await expect(art).toBeVisible();
  await expect(art).toHaveAttribute("aria-hidden", "true");
  await expect(art).toHaveCSS(
    "background-image",
    /dots|data:image\/png/,
  );
  await expect(title).toBeVisible();
  await expect(page.getByRole("main").getByRole("link")).toHaveCount(1);
  await expect
    .poll(() => page.evaluate(() => document.fonts.status))
    .toBe("loaded");
  const box = await art.boundingBox();
  const text = await title.boundingBox();
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThan(text?.y ?? 0);
  const fits = await page
    .locator("html")
    .evaluate((el) => el.scrollWidth === el.clientWidth);
  expect(fits).toBe(true);
}

test("Product shows one action with scripts off", async ({ page }) => {
  await page.goto("http://127.0.0.1:4176/404");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Nothing in here.",
  );
  const main = page.getByRole("main");
  const msg = "This address is empty. It may have moved.";
  await expect(main.getByText(msg)).toBeVisible();
  await expectMissingPageLayout(page);
  const home = main.getByRole("link", { name: "Go home" });
  await expect(home).toHaveAttribute("href", "/");
});

test("Pages shows a document 404 without scripts", async ({ page }) => {
  const url = `${PAGES}/missing-page-for-test`;
  const css = page.waitForResponse(`${PAGES}/_missing.css`);
  const dots = page.waitForResponse(/dots[\w.-]*\.png$/);
  const font = page.waitForResponse(/inter-latin[\w.-]*\.woff2$/);
  const res = await page.goto(url);
  expect(res?.status()).toBe(404);
  expect((await css).ok()).toBe(true);
  expect((await dots).ok()).toBe(true);
  expect((await font).ok()).toBe(true);
  expect(res?.headers()["x-robots-tag"]).toBe("noindex");
  expect(res?.headers()["cache-control"]).toBe("private, no-store");
  expect(await res?.text()).not.toContain("missing-page-for-test");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Nobody is here.",
  );
  const msg = "This address has no page.";
  await expect(page.getByText(msg)).toBeVisible();
  const link = page.getByRole("link", { name: "Make your page" });
  await expect(link).toHaveAttribute("href", `${APP}/studio`);
  await expect(page.locator("script, [style]")).toHaveCount(0);
  await expectMissingPageLayout(page);
});

test("Pages sends plain text to a non-document request", async ({
  request,
}) => {
  const res = await request.get(`${PAGES}/missing-page-for-test`, {
    headers: { accept: "text/plain" },
  });
  expect(res.status()).toBe(404);
  expect(res.headers()["content-type"]).toBe("text/plain");
  expect(await res.text()).toBe("Nobody has a page here.");
});

test("Studio shows a 404 at an unknown path", async ({ page }) => {
  const res = await page.goto(`${APP}/missing/deep/path`);
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Nothing in here.",
  );
  const msg = "This address is empty. It may have moved.";
  await expect(page.getByText(msg)).toBeVisible();
  const home = page.getByRole("link", { name: "Go home" });
  await expect(home).toHaveAttribute("href", "/");
  await expectMissingPageLayout(page);
});

test("Studio leads an unknown name to Pages", async ({ page }) => {
  const res = await page.goto(`${APP}/missing-page-for-test`);
  expect(res?.status()).toBe(404);
  await expect(page).toHaveURL(`${PAGES}/missing-page-for-test`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Nobody is here.",
  );
});
