import { expect, test } from "@playwright/test";

test("holds Settings until its controls can respond", async ({
  page,
}) => {
  const client = Promise.withResolvers<void>();
  await page.route(
    "**/_app/immutable/entry/start.*.js",
    async (route) => {
      await client.promise;
      await route.continue();
    },
  );
  await page.emulateMedia({ colorScheme: "light" });
  try {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const settings = page.getByRole("button", { name: "Settings" });
    await expect(settings).toBeVisible();
    await expect(settings).toBeDisabled();
  } finally {
    client.resolve();
  }
  await page.getByRole("button", { name: "Settings" }).click();
  const dark = page.getByRole("button", { name: "Dark Mode" });
  const label = await dark.locator(".label").elementHandle();
  const html = page.locator("html");
  await dark.click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  expect(await label.evaluate((el) => el.isConnected)).toBe(true);
  await page.getByRole("button", { name: "Light Mode" }).click();
  await expect(html).toHaveAttribute("data-theme", "light");
  expect(await label.evaluate((el) => el.isConnected)).toBe(true);
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "light");
});

test("switches themes without a view transition when motion is paused", async ({
  page,
}) => {
  await page.emulateMedia({
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  await page.addInitScript(() => {
    document.startViewTransition = () => {
      throw new Error("Unexpected view transition");
    };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Dark Mode" }).click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-theme",
    "dark",
  );
});
