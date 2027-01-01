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
const LIVE_STATUS = "Live";
const OFFLINE_STATUS = "Offline";
const WAITING_MESSAGE = "Visitors can't see them yet";

test.beforeEach(({ browserName: _ }, info) => {
  test.skip(
    !["desktop", "narrow-touch"].includes(info.project.name),
    "One wide and one narrow screen cover these controls.",
  );
});

const face = (el: Element) => getComputedStyle(el, "::before").height;

async function publishFor(
  page: Page,
  edit = false,
  addr = `robin-${unique()}`,
) {
  const auth = await join();
  try {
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
    page.getByRole("heading", { name: "Your page", level: 1 }),
  ).toBeAttached();
  await expect(
    page.getByText(LIVE_STATUS, { exact: true }),
  ).toBeVisible();
  const { host, pathname } = new URL(url);
  const link = page.getByRole("link", { name: `${host}${pathname}` });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", url);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAccessibleDescription(LIVE_STATUS);
  await expect(page.locator("iframe")).toHaveCount(0);
  const view = page.getByRole("link", { name: "View", exact: true });
  await expect(view).toHaveAttribute("href", url);
  await expect(view).toHaveAttribute("target", "_blank");
  await expect(page.getByText(/0\s*visits so far/)).toBeVisible();
  await expect(
    page.getByText("Share your link to get your first one."),
  ).toBeVisible();
  const tab = await page.context().newPage();
  expect((await tab.goto(url))?.status()).toBe(200);
  await tab.close();
  const week = page.getByText(/^1\s*visit in 7 days$/);
  await expect
    .poll(async () => {
      await page.reload();
      await link.waitFor();
      return week.isVisible();
    })
    .toBe(true);
  await expect(week).toBeVisible();
  await expect(
    page.getByText("1 in 30 days. Your own visits count too."),
  ).toBeVisible();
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

test("tells search engines about our own pages", async ({
  request,
}) => {
  const map = await request.get(`${APP}/sitemap.xml`);
  const urls = Array.from(
    (await map.text()).matchAll(/<loc>([^<]+)/g),
    ([, url = ""]) => url,
  );
  expect(urls).toEqual([`${APP}/`, `${APP}/privacy`]);
  for (const url of urls) {
    const html = await (await request.get(url)).text();
    expect(html).not.toContain('content="noindex"');
  }
  const rules = await (await request.get(`${APP}/robots.txt`)).text();
  expect(rules).toContain(`Sitemap: ${APP}/sitemap.xml`);
  const front = await (await request.get(`${APP}/`)).text();
  expect(front).toContain('"@type":"WebSite"');
  const src = /"og:image" content="([^"]+)"/.exec(front)?.[1] ?? "";
  expect(src).toMatch(`${APP}/`);
  const pic = await request.get(src);
  expect(pic.headers()["content-type"]).toBe("image/png");
});

test("shows our landing page at / to guests and owners", async ({
  page,
}) => {
  const errors: Array<string> = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(msg.text());
    }
  });
  const root = `${APP}/`;
  const start = page.getByRole("link", { name: "Make your page" });
  const visit = async () => {
    expect((await page.goto(root))?.status()).toBe(200);
    await expect(page.locator("h1.drawn")).toBeAttached();
    await expect(page).toHaveURL(root);
    await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
      "href",
      root,
    );
    // our pages of other areas must not restyle this one.
    await expect(start.first()).toHaveCSS("font-family", /^"?Inter/);
    // rounded icons are strokes, and pixel icons are filled shapes.
    const arrow = page.locator(".latch svg path").first();
    await expect(arrow).toHaveAttribute("stroke", "currentColor");
  };
  await visit();
  await publishFor(page);
  await visit();
  expect(errors).toEqual([]);
  await start.first().click();
  await expect(page).toHaveURL(`${APP}/studio`);
});

test("shows two columns at 1280 px", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  expect(page.viewportSize()?.width).toBe(1280);
  await publishFor(page);
  await page.goto(HOME_URL);
  const home = page.locator(".home");
  const cols = home.locator(":scope > div");
  await expect(cols.nth(0)).toContainText("visits so far");
  const edit = cols.nth(1).getByRole("link", { name: "Edit page" });
  await expect(edit).toBeVisible();
  const offset = await home.evaluate((el) => {
    const { top, bottom } = el.getBoundingClientRect();
    return top + bottom - innerHeight;
  });
  expect(offset).toBe(0);
  const link = home.locator("a.row");
  await link.hover();
  await expect(link).toHaveCSS("background-color", "rgb(42, 42, 42)");
  await page.keyboard.press("Tab");
  await expect(link).toHaveCSS("outline-style", "solid");
  await expect(home).toHaveCSS("grid-template-columns", "444px 444px");
  await expect(page.getByRole("main")).toHaveCSS("width", "960px");
});

test.describe("without visit counts", () => {
  // our page policy refuses a page whose script this test edits.
  test.use({ bypassCSP: true });

  test("shows a live address when counts are missing", async ({
    page,
  }) => {
    const url = await publishFor(page);
    await page.route(HOME_URL, async (route) => {
      const res = await route.fetch();
      const html = await res.text();
      const body = html.replace(
        "visits:{week:0,month:0}",
        "visits:void 0",
      );
      expect(body).not.toBe(html);
      await route.fulfill({ response: res, body });
    });
    await page.goto(HOME_URL);
    const { host, pathname } = new URL(url);
    await expect(
      page.getByText(`${host}/`, { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(pathname.slice(1), { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(LIVE_STATUS, { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/visits so far/)).toHaveCount(0);
  });
});

test("fits a 30-letter address at 320 px", async ({ page }, info) => {
  test.skip(info.project.name !== "narrow-touch");
  expect(page.viewportSize()?.width).toBe(320);
  const addr = `longaddressforourpagex${unique().replaceAll(/\d/g, "m")}`;
  expect(addr).toMatch(/^[a-z]{30}$/);
  const url = await publishFor(page, false, addr);
  await page.goto(HOME_URL);
  const { host, pathname } = new URL(url);
  const link = page.getByRole("link", { name: `${host}${pathname}` });
  await expect(link).toBeVisible();
  const fits = await page
    .locator("html")
    .evaluate((el) => el.scrollWidth === el.clientWidth);
  expect(fits).toBe(true);
  const btn = page.getByRole("button", { name: "Account" });
  await expect(btn.locator("img")).toBeVisible();
  await expect(btn).toHaveCSS("width", "44px");
  await expect(btn).toHaveCSS("height", "44px");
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
  const btn = page.getByRole("button", { name: "Publish changes" });
  await expect(btn).toHaveText("Publish");
  await expect(btn).toHaveAttribute("data-kind", "main");
  expect(await btn.evaluate(face)).toBe("36px");
  const edit = page.getByRole("link", { name: "Edit page" });
  expect(await edit.evaluate(face)).toBe("44px");
  await expect(
    page.locator('main [data-kind="main"]:visible'),
  ).toHaveCount(1);
  await btn.click();
  await expect
    .poll(async () => {
      const own = await page.request.get(`${APP}/api/site`);
      return siteAnswer.parse(await own.json()).changed;
    })
    .toBe(false);
  const live = await page.request.get(url);
  expect(await live.text()).toContain("Draws.");
  await expect(page.getByText(WAITING_MESSAGE)).toHaveCount(0);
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
  const again = page.getByRole("button", { name: "Publish again" });
  await expect(again).toHaveAttribute("data-kind", "main");
  await expect(
    page.locator('main [data-kind="main"]:visible'),
  ).toHaveCount(1);
  await again.click();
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
