import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { imageDimensionsFromData } from "image-dimensions";
import {
  APP,
  draft,
  join,
  PAGES,
  publish,
  save,
  unique,
} from "./service";
import { openSection, sectionRows } from "./studio-settings";

const STUDIO = `${APP}/studio`;

test.beforeEach(({ browserName: _ }, info) => {
  test.skip(
    !["desktop", "narrow-touch"].includes(info.project.name),
    "One wide and one narrow screen cover publishing controls.",
  );
});

async function openSignedInStudio(page: Page, address?: string) {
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

test("publishes from our studio and takes it down", async ({
  page,
}) => {
  const problems: Array<string> = [];
  page.on("pageerror", (err) => problems.push(err.message));
  await openSignedInStudio(page);
  await page.frameLocator("iframe").locator(".bio").click();
  await page.locator('[data-field="bio"]').fill("Paints boats.");
  await openSection(page, "Profile", "Pictures");
  const group = page.getByRole("group", {
    name: "Banner",
    exact: true,
  });
  await group
    .locator('input[type="file"]')
    .setInputFiles("static/media/banner.webp");
  await group.getByRole("button", { name: "Use picture" }).click();
  const trigger = page
    .locator(".studio > header")
    .getByRole("button", { name: "Publish", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("Choose your address");
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.mouse.click(0, 0);
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await openSection(page, "Site", "Address");
  const panel = page.getByRole("region", { name: "Address" });
  const address = `robin-${unique()}`;
  const box = panel.getByRole("textbox", { name: "Address" });
  await box.fill("a");
  await panel
    .getByRole("button", { name: "Publish", exact: true })
    .click();
  await expect(box).toHaveAttribute("aria-invalid", "true");
  await expect(box).toHaveAccessibleDescription(
    "3 to 30 letters, digits and hyphens. Use 3 to 30 characters.",
  );

  await page.getByRole("button", { name: "Back to Site" }).click();
  await trigger.click();
  await dialog.getByRole("textbox", { name: "Address" }).fill(address);
  await dialog
    .getByRole("button", { name: "Publish", exact: true })
    .click();
  await expect(dialog).toHaveAccessibleName("Your page is live");
  await expect(
    dialog.getByRole("link", { name: "View" }),
  ).toHaveAttribute("href", `${PAGES}/${address}`);
  await expect(
    dialog.getByRole("button", { name: "Copy link" }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Publish changes" }),
  ).toHaveCount(0);
  await dialog.getByRole("button", { name: "Close" }).click();
  const row = sectionRows(page, "Site").getByRole("button", {
    name: "Address",
  });
  await expect(row).toHaveAccessibleDescription(`${PAGES}/${address}`);

  const live = await page.context().newPage();
  await live.goto(`${PAGES}/${address}`);
  await expect(live.locator(".bio")).toHaveText("Paints boats.");
  const meta = live.locator('meta[property="og:image"]');
  await expect(meta).toHaveAttribute("content", /\.jpg$/);
  const file = await live.request.get(
    (await meta.getAttribute("content")) ?? "",
  );
  expect(file.headers()["content-type"]).toBe("image/jpeg");
  expect(imageDimensionsFromData(await file.body())).toMatchObject({
    type: "jpeg",
    width: 1200,
    height: 630,
  });

  await openSection(page, "Site", "Address");
  const view = panel.getByRole("link", { name: "View" });
  await expect(view).toHaveAttribute("href", `${PAGES}/${address}`);
  await panel
    .getByRole("button", { name: "Take page offline" })
    .click();
  await expect(panel.getByText("Live", { exact: true })).toBeVisible();
  const sheet = page.getByRole("dialog", {
    name: "Take your page offline?",
  });
  await sheet
    .getByRole("button", { name: "Yes, take offline" })
    .click();
  await expect(
    panel.getByText("Offline", { exact: true }),
  ).toBeVisible();
  await expect(panel.getByText(address, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Back to Site" }).click();
  await expect(row).toHaveAccessibleDescription("Not published");
  expect((await live.reload())?.status()).toBe(404);
  await expect(live.getByRole("heading", { level: 1 })).toHaveText(
    "Nobody is here.",
  );
  const msg = "This address has no page.";
  await expect(live.getByText(msg)).toBeVisible();
  expect(problems).toEqual([]);
});

test("shows at most one main action on each active screen", async ({
  page,
}) => {
  await openSignedInStudio(page);
  const main = '[data-kind="main"]:visible';
  await expect(page.locator(main)).toHaveCount(1);

  await openSection(page, "Site", "Address");
  const panel = page.getByRole("region", { name: "Address" });
  await expect(panel.locator(main)).toHaveText("Publish");
  await expect(page.locator(main)).toHaveCount(1);

  await page
    .locator(".studio > header")
    .getByRole("button", { name: "Publish" })
    .click();
  const sheet = page.getByRole("dialog", {
    name: "Choose your address",
  });
  await expect(sheet.locator(main)).toHaveText("Publish");
  await expect(sheet.locator(main)).toHaveCount(1);
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(page.locator(main)).toHaveCount(1);
});

test("retries a failed publish with its original address", async ({
  page,
}) => {
  await openSignedInStudio(page);
  await page.route(
    "**/api/site/publish",
    (route) =>
      route.fulfill({
        status: 503,
        json: { message: "Try publishing later." },
      }),
    { times: 1 },
  );
  await page
    .locator(".studio > header")
    .getByRole("button", { name: "Publish" })
    .click();
  const sheet = page.getByRole("dialog", {
    name: "Choose your address",
  });
  const address = `robin-${unique()}`;
  const box = sheet.getByRole("textbox", { name: "Address" });
  await box.fill(address);
  await sheet
    .getByRole("button", { name: "Publish", exact: true })
    .click();
  await expect(sheet.getByRole("alert")).toBeVisible();
  await expect(box).toHaveValue(address);
  await sheet.getByRole("button", { name: "Try again" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Your page is live" })
      .getByRole("link", { name: "View" }),
  ).toHaveAttribute("href", `${PAGES}/${address}`);
});

test("changes an address and publishes waiting edits", async ({
  page,
}) => {
  const old = `robin-${unique()}`;
  const address = `robin-${unique()}-new-address-123`;
  await openSignedInStudio(page, old);
  await page.frameLocator("iframe").locator(".bio").click();
  await page.locator('[data-field="bio"]').fill("Paints trains.");
  await openSection(page, "Site", "Address");
  const panel = page.getByRole("region", { name: "Address" });
  const btn = panel.getByRole("button", { name: "Change address" });
  await btn.click();
  const dialog = page.getByRole("dialog", {
    name: "Choose your address",
  });
  await expect(dialog).toContainText("Your old link stops working.");
  const box = dialog.getByRole("textbox", { name: "Address" });
  await expect(box).toHaveValue(old);
  await expect(box).toHaveAttribute("maxlength", "30");
  await box.fill(address);
  await expect(box).toHaveValue(address);
  await dialog
    .getByRole("button", { name: "Publish at this address" })
    .click();
  await expect(dialog).toBeHidden();
  await expect(btn).toBeFocused();
  await expect(panel.getByText(address, { exact: true })).toBeVisible();
  expect(await panel.evaluate((el) => el.scrollWidth)).toBe(
    await panel.evaluate((el) => el.clientWidth),
  );
  await expect(
    panel.getByRole("link", { name: "View" }),
  ).toHaveAttribute("href", `${PAGES}/${address}`);
  expect((await page.request.get(`${PAGES}/${old}`)).status()).toBe(
    404,
  );
  await page.goto(`${PAGES}/${address}`);
  await expect(page.locator(".bio")).toHaveText("Paints trains.");
});
