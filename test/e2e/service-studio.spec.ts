import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { imageDimensionsFromData } from "image-dimensions";
import type { SiteAnswer } from "#boundary/api-contract.ts";
import { emptySite } from "#studio/start.ts";
import { openSection, openWork, sectionRows } from "./studio-settings";

const APP = "http://localhost:4177";
const PAGES = "http://127.0.0.1:4177";
const STUDIO = `${APP}/studio`;

test.beforeEach(({ browserName: _ }, info) => {
  test.skip(
    !["desktop", "narrow-touch"].includes(info.project.name),
    "One wide and one narrow screen cover our dialog.",
  );
});

const unique = () => crypto.randomUUID().slice(0, 8);
const field = (page: Page, name: string) =>
  page.locator(`[data-field="${name}"]`);
const press = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).first().click();
const preview = (page: Page) => page.frameLocator("iframe");

async function join(page: Page) {
  const res = await page.request.post(`${APP}/api/auth/sign-up/email`, {
    headers: { origin: APP },
    data: {
      name: "Robin",
      email: `${unique()}@robin.example`,
      password: crypto.randomUUID(),
    },
  });
  expect(res.status()).toBe(200);
}

async function write(page: Page, name: string, text: string) {
  await preview(page).locator(`.${name}`).click();
  await field(page, name).fill(text);
}

test("lets a guest edit and asks them to sign in", async ({ page }) => {
  await page.goto(STUDIO);
  await write(page, "bio", "Paints boats.");
  await press(page, "Publish");
  await expect(
    page.getByRole("heading", { name: "Sign in to publish" }),
  ).toBeVisible();
  await press(page, "Close");
  await openSection(page, "Site", "Address");
  await expect(
    page.getByRole("region", { name: "Address", exact: true }),
  ).toContainText("Sign in to publish");
  await expect(
    page.getByRole("button", { name: "Continue with GitHub" }),
  ).toBeVisible();
  await press(page, "Back to Site");
  const rows = sectionRows(page, "Site").getByRole("button");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toHaveAccessibleName("Address");
  await expect(rows.nth(0)).toHaveAccessibleDescription(
    "Not published",
  );
  await expect(rows.nth(1)).toHaveAccessibleName("Connections");
  await expect(rows.nth(2)).toHaveAccessibleName("Account");
  await expect(rows.nth(2)).toHaveAccessibleDescription(
    "Not signed in",
  );
  await openSection(page, "Site", "Account");
  await expect(
    page.getByRole("button", { name: "Continue with GitHub" }),
  ).toBeVisible();
  await join(page);
  await page.reload();
  // what a guest made moves into their new account.
  await expect(preview(page).locator(".bio")).toHaveText(
    "Paints boats.",
  );
});

test("clears a malformed saved player in Work", async ({ page }) => {
  const docs = {
    ...emptySite("Robin"),
    work: [
      {
        id: "first",
        title: "Painted boats",
        text: "A post worth keeping.",
        pictures: [],
        links: [],
        credits: [],
        player: { address: "https://vimeo.com/123456" },
      },
    ],
  };
  await page.route("**/api/site", (route) =>
    route.fulfill({
      json: {
        owner: "robin",
        revision: 1,
        address: null,
        published: false,
        changed: false,
        runs: false,
        notice: null,
        pages: PAGES,
        docs,
        github: { state: "none" },
      } satisfies SiteAnswer,
    }),
  );
  await page.goto(STUDIO);
  await openWork(page, { section: "Media" });
  const el = field(page, "player");
  await expect(el).toHaveValue("");
  await expect(el).toHaveAttribute("aria-invalid", "true");
  await expect(el).toHaveAccessibleDescription(/^Use a share link/);
  const clear = page.getByRole("button", { name: "Clear address" });
  await clear.click();
  await expect(el).toHaveAttribute("aria-invalid", "false");
  await expect(clear).toHaveCount(0);
  await expect(preview(page).locator("article h2")).toHaveText(
    "Painted boats",
  );
});

test("restores a hosted draft with a legacy post count", async ({
  page,
}) => {
  const start = emptySite("Robin");
  const docs = {
    ...start,
    profile: {
      ...start.profile,
      bio: "Paints boats.",
      numbers: ["following", "followers", "stars", "posts"],
      following: 5,
      followers: 8,
    },
  };
  await page.route("**/api/site", (route) =>
    route.fulfill({
      json: {
        owner: "robin",
        revision: 1,
        address: null,
        published: false,
        changed: false,
        runs: false,
        notice: null,
        pages: PAGES,
        docs,
        github: { state: "none" },
      } satisfies SiteAnswer,
    }),
  );
  await page.goto(STUDIO);
  const count = preview(page).locator(".post-count");
  await expect(count).toHaveText("0 Posts");
  await expect(preview(page).locator(".bio")).toHaveText(
    "Paints boats.",
  );
  await count.click();
  const box = page.getByRole("checkbox", {
    name: "Show number of posts",
  });
  await expect(box).toBeChecked();
  await box.uncheck();
  await expect(count).toHaveCount(0);
});

test("publishes from our studio and takes it down", async ({
  page,
}) => {
  const problems: Array<string> = [];
  page.on("pageerror", (err) => problems.push(err.message));
  await join(page);
  await page.goto(STUDIO);
  await write(page, "bio", "Paints boats.");
  await openSection(page, "Profile", "Pictures");
  const banner = page.getByRole("group", {
    name: "Banner",
    exact: true,
  });
  await banner
    .locator('input[type="file"]')
    .setInputFiles("static/media/banner.webp");
  await banner.getByRole("button", { name: "Use picture" }).click();
  await press(page, "Publish");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("Publish your page");
  await dialog.getByRole("button", { name: "Close" }).click();
  await openSection(page, "Site", "Address");
  const panel = page.getByRole("region", { name: "Address" });
  const address = `robin-${unique()}`;
  const box = panel.getByRole("textbox", { name: "Address" });
  const btn = panel.getByRole("button", { name: "Publish" });
  await box.fill("a");
  await btn.click();
  await expect(box).toHaveAttribute("aria-invalid", "true");
  await expect(box).toHaveAccessibleDescription(
    "Use 3 to 30 characters.",
  );
  await box.fill(address);
  await btn.click();
  await expect(
    panel.getByRole("link", { name: "Open your page" }),
  ).toHaveAttribute("href", `${PAGES}/${address}`);
  await press(page, "Back to Site");
  const row = sectionRows(page, "Site").getByRole("button", {
    name: "Address",
  });
  await expect(row).toHaveAccessibleDescription(`${PAGES}/${address}`);
  await press(page, "Publish");
  await expect(dialog).toHaveAccessibleName("Your page is live");
  await expect(dialog.getByRole("button")).toHaveText([
    "Update page",
    "Close",
  ]);
  await dialog.getByRole("button", { name: "Close" }).click();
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
  await panel.getByRole("button", { name: "Take down" }).click();
  await expect(
    panel.getByRole("link", { name: "Open your page" }),
  ).toBeVisible();
  await panel.getByRole("button", { name: "Sure?" }).click();
  await expect(
    panel.getByText("Not published", { exact: true }),
  ).toBeVisible();
  await expect(box).toHaveValue(address);
  await press(page, "Back to Site");
  await expect(row).toHaveAccessibleDescription("Not published");
  expect((await live.reload())?.status()).toBe(404);
  expect(problems).toEqual([]);
});

test("saves by itself and opens on another device", async ({
  page,
  browser,
}) => {
  await join(page);
  await page.goto(STUDIO);
  await write(page, "bio", "Paints boats.");
  const saved = await page.waitForResponse(
    (res) => res.request().method() === "PUT",
  );
  expect(saved.status()).toBe(200);
  const cookies = await page.context().cookies();
  const other = await browser.newContext();
  await other.addCookies(cookies);
  const phone = await other.newPage();
  await phone.goto(STUDIO);
  await expect(preview(phone).locator(".bio")).toHaveText(
    "Paints boats.",
  );
  await other.close();
});

test("saves before it signs out and leaves nothing behind", async ({
  page,
}) => {
  await join(page);
  await page.goto(STUDIO);
  await write(page, "bio", "Paints boats.");
  const cookies = await page.context().cookies();
  await openSection(page, "Site", "Account");
  const saved = page.waitForResponse(
    (res) => res.request().method() === "PUT",
  );
  await press(page, "Sign out");
  expect((await saved).status()).toBe(200);
  await expect(preview(page).locator(".bio")).toHaveText(
    "Say in one line what you do.",
  );
  expect(cookies.length).toBeGreaterThan(0);
});

test("hides a draft once its session ends", async ({ page }) => {
  await join(page);
  await page.goto(STUDIO);
  await write(page, "bio", "Paints boats.");
  await expect(page.getByRole("status").first()).toHaveText("Saving…");
  await page.context().clearCookies();
  await page.reload();
  await expect(preview(page).locator(".bio")).toHaveText(
    "Say in one line what you do.",
  );
});

test("asks when a guest already has a saved site", async ({ page }) => {
  await join(page);
  await page.goto(STUDIO);
  await write(page, "bio", "Paints boats.");
  await page.waitForResponse((res) => res.request().method() === "PUT");
  const cookies = await page.context().cookies();
  await page.context().clearCookies();
  await page.reload();
  await write(page, "bio", "Paints trains.");
  await page.context().addCookies(cookies);
  await page.reload();
  await expect(preview(page).locator(".bio")).toHaveText(
    "Paints boats.",
  );
  await press(page, "Use the other one");
  await expect(preview(page).locator(".bio")).toHaveText(
    "Paints trains.",
  );
  await press(page, "Undo");
  await expect(preview(page).locator(".bio")).toHaveText(
    "Paints boats.",
  );
});

test("saves a last edit while an earlier save still runs", async ({
  page,
}) => {
  await join(page);
  const bodies: Array<string> = [];
  await page.route("**/api/site", async (route) => {
    if (route.request().method() === "PUT") {
      bodies.push(route.request().postData() ?? "");
      await new Promise((done) => {
        setTimeout(done, 1500);
      });
    }
    await route.continue();
  });
  await page.goto(STUDIO);
  await write(page, "bio", "First words.");
  await page.waitForRequest((req) => req.method() === "PUT");
  await field(page, "bio").fill("Last words.");
  await openSection(page, "Site", "Account");
  const loaded = page.waitForEvent("load");
  await press(page, "Sign out");
  await loaded;
  expect(bodies.at(-1)).toContain("Last words.");
});

test("guards both publish buttons", async ({ page }) => {
  await join(page);
  const gate = Promise.withResolvers<void>();
  let calls = 0;
  await page.route("**/api/site/publish", async (route) => {
    calls += 1;
    await gate.promise;
    await route.continue();
  });
  await page.goto(STUDIO);
  await write(page, "bio", "Paints boats.");
  await openSection(page, "Site", "Address");
  await field(page, "address").fill(`robin-${unique()}`);
  const panel = page.getByRole("region", { name: "Address" });
  const btn = panel.getByRole("button", { name: "Publish" });
  const dialog = page.getByRole("dialog");
  try {
    await btn.click();
    await btn.dispatchEvent("click");
    await press(page, "Back to Site");
    await press(page, "Publish");
    const el = dialog.getByRole("button", { name: "Publish" });
    await expect(el).toHaveAttribute("aria-disabled", "true");
    await el.dispatchEvent("click");
  } finally {
    gate.resolve();
  }
  await expect(dialog).toHaveAccessibleName("Your page is live");
  expect(calls).toBe(1);
});

test("offers to leave when a last save fails", async ({ page }) => {
  await join(page);
  await page.route("**/api/site", (route) =>
    route.request().method() === "PUT"
      ? route.fulfill({ status: 503, json: { message: "Try again." } })
      : route.continue(),
  );
  await page.goto(STUDIO);
  await write(page, "bio", "Paints boats.");
  await openSection(page, "Site", "Account");
  await press(page, "Sign out");
  const load = page.waitForEvent("load");
  await press(page, "Leave anyway");
  await load;
  await expect(preview(page).locator(".bio")).toHaveText(
    "Say in one line what you do.",
  );
});
