import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { imageDimensionsFromData } from "image-dimensions";
import type { SiteAnswer } from "#boundary/api-contract.ts";
import { emptySite } from "#studio/start.ts";
import { openSection, openWork } from "./studio-settings";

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
  const address = `robin-${unique()}`;
  await field(page, "address").fill("a");
  await page.locator("dialog .main").click();
  await expect(
    page.locator("dialog").getByText("Use 3 to 30 characters."),
  ).toBeVisible();
  await field(page, "address").fill(address);
  await page.locator("dialog .main").click();
  await expect(
    page.getByRole("heading", { name: "Your page is live" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open your page" }),
  ).toHaveAttribute("href", `${PAGES}/${address}`);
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

  await press(page, "Take down");
  await press(page, "Sure?");
  await expect(
    page.getByRole("heading", { name: "Publish your page" }),
  ).toBeVisible();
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
  await press(page, "Publish");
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
  await press(page, "Publish");
  const loaded = page.waitForEvent("load");
  await press(page, "Sign out");
  await loaded;
  expect(bodies.at(-1)).toContain("Last words.");
});
