import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { siteAnswer } from "#boundary/api-contract.ts";
import {
  APP,
  PAGES,
  draft,
  join,
  publish,
  save,
  unique,
} from "./service";

const HOME_URL = `${APP}/home`;
const LIVE_STATUS = "Your page is live";
const OFFLINE_STATUS = "Your page is offline";
const WAITING_MESSAGE = "You have changes that visitors can't see yet.";

test.beforeEach(({ browserName: _ }, info) => {
  test.skip(
    !["desktop", "narrow-touch"].includes(info.project.name),
    "One wide and one narrow screen cover these controls.",
  );
});

async function publishFor(page: Page, edit = false) {
  const auth = await join();
  try {
    const addr = `robin-${unique()}`;
    const docs = await draft(auth, "Paints boats.");
    expect((await save(auth, docs, 0)).status()).toBe(200);
    expect((await publish(auth, addr)).status()).toBe(200);
    if (edit) {
      const next = {
        ...docs,
        profile: { ...docs.profile, bio: "Draws." },
      };
      expect((await save(auth, next, 1)).status()).toBe(200);
    }
    await page
      .context()
      .addCookies((await auth.storageState()).cookies);
    return `${PAGES}/${addr}`;
  } finally {
    await auth.dispose();
  }
}

test("sends guests and people without an address to Studio", async ({
  request,
}) => {
  const guest = await request.get(HOME_URL, { maxRedirects: 0 });
  expect(guest.status()).toBe(302);
  expect(guest.headers()["location"]).toBe("/studio");
  const auth = await join();
  try {
    const docs = await draft(auth, "Paints boats.");
    expect((await save(auth, docs, 0)).status()).toBe(200);
    const res = await auth.get(HOME_URL, { maxRedirects: 0 });
    expect(res.status()).toBe(302);
    expect(res.headers()["location"]).toBe("/studio");
  } finally {
    await auth.dispose();
  }
});

test("shows a live page and opens Account with focus", async ({
  page,
}) => {
  const url = await publishFor(page);
  const res = await page.goto(HOME_URL);
  expect(res?.headers()["cache-control"]).toBe("private, no-store");
  await expect(page).toHaveTitle("Your page · Wrap me in X");
  await expect(
    page.getByText(LIVE_STATUS, { exact: true }),
  ).toBeVisible();
  const { host, pathname } = new URL(url);
  await expect(page.getByText(`${host}${pathname}`)).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  const view = page.getByRole("link", { name: "View", exact: true });
  await expect(view).toHaveAttribute("href", url);
  await expect(view).toHaveAttribute("target", "_blank");
  const title = page.getByRole("heading", { name: "Visits" });
  const card = page.locator(".card").filter({ has: title });
  await expect(
    card.getByText("No visits yet. Share your link to get some."),
  ).toBeVisible();
  const tab = await page.context().newPage();
  expect((await tab.goto(url))?.status()).toBe(200);
  await tab.close();
  await expect
    .poll(async () => {
      await page.reload();
      await title.waitFor();
      return card.locator("dd").allTextContents();
    })
    .toEqual(["1", "1"]);
  await expect(card.getByText("Last 7 days")).toBeVisible();
  await expect(card.getByText("Last 30 days")).toBeVisible();
  const row = page.getByRole("button", {
    name: "Account",
    exact: true,
  });
  await row.click();
  const back = page.getByRole("button", { name: "Back", exact: true });
  await expect(back).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Sign out" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Your page" }),
  ).toHaveCount(0);
  await back.click();
  await expect(row).toBeFocused();
  await expect(page).toHaveURL(HOME_URL);
});

test("retries loading a draft after a service failure", async ({
  page,
}) => {
  const url = await publishFor(page);
  await page.route(
    "**/api/site",
    (route) => route.fulfill({ status: 503 }),
    { times: 1 },
  );
  await page.goto(HOME_URL);
  await expect(page.getByRole("alert")).toHaveText(
    "Could not load your draft.",
  );
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("link", { name: "View" }),
  ).toHaveAttribute("href", url);
  await expect(page).toHaveURL(HOME_URL);
});

test("publishes a waiting change and clears its card", async ({
  page,
}) => {
  const url = await publishFor(page, true);
  await page.goto(HOME_URL);
  await expect(page.getByText(WAITING_MESSAGE)).toBeVisible();
  await page.getByRole("button", { name: "Publish changes" }).click();
  await expect(page.getByText(WAITING_MESSAGE)).toHaveCount(0);
  await expect
    .poll(async () => {
      const own = await page.request.get(`${APP}/api/site`);
      return siteAnswer.parse(await own.json()).changed;
    })
    .toBe(false);
  const live = await page.request.get(url);
  expect(await live.text()).toContain("Draws.");
  await page.reload();
  await expect(
    page.getByText(LIVE_STATUS, { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(WAITING_MESSAGE)).toHaveCount(0);
});

test("takes a page offline and publishes it again", async ({
  page,
}) => {
  const url = await publishFor(page);
  await page.goto(HOME_URL);
  await page.getByRole("button", { name: "Take page offline" }).click();
  await expect(
    page.getByText(LIVE_STATUS, { exact: true }),
  ).toBeVisible();
  const sheet = page.getByRole("dialog", {
    name: "Take your page offline?",
  });
  await expect(
    sheet.getByRole("button", { name: "Keep it online" }),
  ).toBeFocused();
  await sheet
    .getByRole("button", { name: "Yes, take offline" })
    .click();
  await expect(
    page.getByText(OFFLINE_STATUS, { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "View" })).toHaveCount(0);
  expect((await page.request.get(url)).status()).toBe(404);
  await page.getByRole("button", { name: "Publish again" }).click();
  await expect(
    page.getByText(LIVE_STATUS, { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "View" }),
  ).toHaveAttribute("href", url);
});

test("shows a moderation notice on an offline page", async ({
  page,
}) => {
  await publishFor(page);
  const msg = "We found private information on this page.";
  await page.route("**/api/site", async (route) => {
    const res = await route.fetch();
    const own = siteAnswer.parse(await res.json());
    await route.fulfill({
      response: res,
      json: { ...own, published: false, changed: false, notice: msg },
    });
  });
  await page.goto(HOME_URL);
  await expect(
    page.getByText(OFFLINE_STATUS, { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "We took your page down" }),
  ).toBeVisible();
  await expect(page.getByText(msg)).toBeVisible();
  await expect(
    page.getByText("Fix this, then publish again."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Publish again" }),
  ).toHaveCount(0);
});

for (const mode of ["light", "dark"] as const) {
  test(`renders an accessible start page in ${mode}`, async ({
    page,
  }) => {
    await publishFor(page, true);
    await page.emulateMedia({ colorScheme: mode });
    await page.goto(HOME_URL);
    await expect(
      page.getByText(LIVE_STATUS, { exact: true }),
    ).toBeVisible();
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(violations.map(({ id }) => id)).toEqual([]);
  });
}
