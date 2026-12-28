import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { unzipSync } from "fflate";
import { APP, draft, join, publish, save, unique } from "./service";
import { openSection } from "./studio-settings";

const STUDIO = `${APP}/studio`;
const COLOR_SCHEMES: Array<"light" | "dark"> = ["light", "dark"];

test.beforeEach(({ browserName: _ }, info) => {
  test.skip(
    !["desktop", "narrow-touch"].includes(info.project.name),
    "One wide and one narrow screen cover our account controls.",
  );
});

async function signIn(page: Page, address?: string) {
  const auth = await join();
  try {
    if (address !== undefined) {
      const docs = await draft(auth, "Paints boats.");
      expect((await save(auth, docs, 0)).status()).toBe(200);
      expect((await publish(auth, address)).status()).toBe(200);
    }
    const { cookies } = await auth.storageState();
    await page.context().addCookies(cookies);
  } finally {
    await auth.dispose();
  }
  await page.goto(STUDIO);
}

async function openAccount(page: Page) {
  await openSection(page, "Site", "Account");
  return page.getByRole("region", { name: "Account", exact: true });
}

test("downloads current content and pictures", async ({ page }) => {
  const address = `robin-${unique()}`;
  await signIn(page, address);
  const bio = page.frameLocator("iframe").locator(".bio");
  await expect(bio).toHaveText("Paints boats.");
  await bio.click();
  await page.locator('[data-field="bio"]').fill("Paints trains.");
  const panel = await openAccount(page);
  const event = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Download my site" }).click();
  const file = await event;
  expect(file.suggestedFilename()).toBe(`${address}.zip`);
  const files = unzipSync(await readFile(await file.path()));
  expect(Object.keys(files)).toEqual([
    "content/profile.json",
    "content/look.json",
    "content/work/first.json",
    expect.stringMatching(/^static\/media\/[a-f\d]{64}\.webp$/),
  ]);
  const json = new TextDecoder().decode(files["content/profile.json"]);
  expect(json).toContain("Paints trains.");
});

test("requires confirmation and returns to a guest studio", async ({
  page,
}) => {
  const address = `robin-${unique()}`;
  await signIn(page, address);
  const panel = await openAccount(page);
  const trigger = panel.getByRole("button", { name: "Delete account" });
  const privacy = panel.getByRole("link", { name: "Privacy" });
  await expect(privacy).toHaveAttribute("href", "/privacy");
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("Delete your account?");
  await expect(dialog.getByRole("listitem")).toContainText([
    "Page, pictures and draft",
    "Our access to GitHub",
    address,
  ]);
  await expect(
    dialog.getByRole("button", { name: "Download my site first" }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  const field = dialog.getByRole("textbox");
  const del = dialog.getByRole("button", { name: "Delete account" });
  await field.fill("delete");
  await expect(del).toHaveAttribute("aria-disabled", "true");
  await del.click({ force: true });
  await del.press("Enter");
  await expect(dialog).toHaveAccessibleName("Delete your account?");
  expect(
    await del.evaluate((el) =>
      el.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      ),
    ),
  ).toBe(false);
  await field.fill(`  ${address.toUpperCase()}  `);
  await expect(del).toHaveAttribute("aria-disabled", "false");
  const { violations } = await new AxeBuilder({ page })
    .include("dialog[open]")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
  await del.click();
  await expect(dialog).toHaveAccessibleName("Your account is deleted.");
  await expect(dialog.getByRole("button")).toHaveCount(1);
  const load = page.waitForEvent("load");
  await dialog.getByRole("button", { name: "Back to studio" }).click();
  await load;
  await expect(page.frameLocator("iframe").locator(".bio")).toHaveText(
    "Say in one line what you do.",
  );
  await openAccount(page);
  const login = panel.getByRole("button", {
    name: "Continue with GitHub",
  });
  await expect(login).toBeVisible();
  await expect(privacy).toHaveAttribute("href", "/privacy");
});

test("offers a new GitHub sign-in after session expiry", async ({
  page,
}) => {
  await signIn(page);
  const panel = await openAccount(page);
  await page.route("**/api/auth/delete-user", (route) => {
    const req = route.request();
    expect(req.method()).toBe("POST");
    expect(req.headers()["x-account"]).toBeTruthy();
    expect(req.postData()).toBe("{}");
    return route.fulfill({
      status: 400,
      json: { code: "SESSION_EXPIRED", message: "Session expired" },
    });
  });
  await panel.getByRole("button", { name: "Delete account" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill("delete");
  await dialog.getByRole("button", { name: "Delete account" }).click();
  const hint = dialog.getByText("Sign in again first, then delete.");
  const login = dialog.getByRole("button", {
    name: "Continue with GitHub",
  });
  await expect(hint).toBeVisible();
  await expect(login).toBeVisible();
});

for (const mode of COLOR_SCHEMES) {
  test(`renders accessible hosted privacy in ${mode}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: mode });
    const res = await page.goto(`${APP}/privacy`);
    const html = await res?.text();
    expect(html).toContain("What we keep when you sign in");
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toHaveCount(1);
    await expect(title).toHaveText("Privacy");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `${APP}/privacy`,
    );
    const back = page.getByRole("link", { name: "Back to studio" });
    await expect(back).toHaveAttribute("href", "/studio");
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(violations.map(({ id }) => id)).toEqual([]);
  });
}

test("explains a sign-in that did not finish", async ({ page }) => {
  await page.goto(
    `${APP}/api/auth/callback/github?error=access_denied`,
  );
  await expect(page).toHaveURL(/\/sign-in\?/);
  await expect(
    page.getByRole("heading", { name: "You’re not signed in" }),
  ).toBeVisible();
  await page.goto(`${APP}/sign-in?error=test_version`);
  await expect(
    page.getByText("Only its owner can sign in"),
  ).toBeVisible();
  await page.goto(`${APP}/sign-in?error=young_account`);
  await expect(page.getByText("at least 30 days old")).toBeVisible();
  await page.goto(`${APP}/sign-in?error=<b>words</b>`);
  await expect(page.getByText("Sign-in did not finish")).toBeVisible();
  await page.getByRole("link", { name: "Back to studio" }).click();
  await expect(page).toHaveURL(`${APP}/studio`);
});
