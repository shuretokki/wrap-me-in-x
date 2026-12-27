import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { GithubAnswer } from "#boundary/api-contract.ts";
import { GITHUB_LOGIN_HEADER } from "#lib/content/calendar.ts";
import { githubRepo } from "./github";
import { openSection, settingsTab, workRows } from "./studio-settings";

const APP = "http://localhost:4177";
const STUDIO_URL = `${APP}/studio`;
const CALENDAR_URL = `${APP}/api/github`;
const snapshot = {
  login: "robin",
  calendar: { total: 1, from: "2025-12-21", days: [1] },
  counts: { public_repos: 2 },
  projects: {
    repos: [
      githubRepo("finch", { homepage: "https://example.com/finch" }),
      githubRepo("wren", { homepage: "http://example.com/wren" }),
      githubRepo("heron"),
    ],
    limited: false,
  },
  events: [],
} satisfies GithubAnswer;
const preview = (page: Page) => page.frameLocator("iframe");
const group = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
async function openConnectionSheet(page: Page, name: string) {
  await group(page, "Connections")
    .getByRole("button", { name })
    .click();
  return page.getByRole("dialog", { name });
}

test.beforeEach(async ({ page }, info) => {
  test.skip(
    info.project.name !== "desktop",
    "Use a wide studio panel.",
  );
  const signup = await page.request.post(
    `${APP}/api/auth/sign-up/email`,
    {
      headers: { origin: APP },
      data: {
        name: "Robin",
        email: `${crypto.randomUUID()}@robin.example`,
        password: crypto.randomUUID(),
      },
    },
  );
  expect(signup.ok()).toBe(true);
  await page.route(`${APP}/api/site`, async (route) => {
    if (route.request().method() !== "GET") {
      await route.continue();
      return;
    }
    const res = await route.fetch();
    expect(res.ok()).toBe(true);
    await route.fulfill({
      response: res,
      json: {
        ...(await res.json()),
        changed: false,
        github: { state: "known", login: "robin" },
      },
    });
  });
  await page.route(CALENDAR_URL, (route) =>
    route.fulfill({ json: snapshot }),
  );
  await page.goto(STUDIO_URL);
  await expect(preview(page).locator("#profile-name")).toBeVisible();
});

test("chooses projects and imports three posts in one undo", async ({
  page,
}) => {
  const frame = preview(page);
  await expect(frame.getByRole("tab", { name: "GitHub" })).toHaveCount(
    0,
  );
  await openSection(page, "Site", "Connections");
  const bar = page.getByRole("navigation", { name: "Settings" });
  expect(
    await bar
      .getByRole("button")
      .evaluateAll((all) =>
        all.every((el) => el.scrollWidth <= el.clientWidth),
      ),
  ).toBe(true);
  const account = group(page, "Connections");
  await account.getByRole("button", { name: "Connect GitHub" }).click();
  await expect(
    account.getByRole("switch", { name: "GitHub tab" }),
  ).toBeChecked();
  const panel = frame.getByRole("tabpanel", { name: "GitHub" });
  await expect(
    panel.getByText("Nothing public in the last 30 days."),
  ).toBeVisible();

  const picks = await openConnectionSheet(page, "Projects on your tab");
  await picks.getByRole("checkbox", { name: "heron" }).check();
  await picks.getByRole("checkbox", { name: "finch" }).check();
  const featured = panel.getByRole("region", { name: "Projects" });
  await expect(featured.locator("strong")).toHaveText([
    "heron",
    "finch",
  ]);

  await picks.getByRole("button", { name: "Close" }).click();
  await expect(
    account.getByRole("button", { name: "Projects on your tab" }),
  ).toHaveAccessibleDescription("2 of 6 chosen");
  const imports = await openConnectionSheet(
    page,
    "Add projects as posts",
  );
  await imports.getByRole("button", { name: "Add posts" }).click();
  await expect(imports.getByRole("status")).toHaveText(
    "Pick a few projects",
  );
  for (const name of ["finch", "wren", "heron"]) {
    await imports
      .getByRole("checkbox", { name: new RegExp(name) })
      .check();
  }
  await imports.getByRole("button", { name: "Add 3 posts" }).click();
  await expect(
    imports.getByRole("checkbox", { name: /finch.*Added/ }),
  ).toBeDisabled();

  await imports.getByRole("button", { name: "Close" }).click();
  await settingsTab(page, "Work").click();
  await expect(
    workRows(page).getByRole("button", { name: "finch", exact: true }),
  ).toBeVisible();
  const posts = frame.locator("article");
  const titles = posts.locator("h2");
  await expect(titles.first()).toHaveText("finch");
  await expect(titles.nth(1)).toHaveText("wren");
  await expect(titles.nth(2)).toHaveText("heron");
  await expect(
    posts.first().getByText("Built for a small screen."),
  ).toBeVisible();
  await expect(posts.first().locator("time")).toHaveAttribute(
    "datetime",
    "2024-04",
  );
  await expect(posts.first().getByRole("link").first()).toHaveAttribute(
    "href",
    "https://example.com/finch",
  );
  await expect(posts.first().getByRole("link").nth(1)).toHaveAttribute(
    "href",
    "https://github.com/Robin/finch",
  );
  await expect(posts.nth(1).getByRole("link")).toHaveCount(1);
  await expect(
    posts.first().getByRole("button", { name: /^Open/ }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(
    titles.filter({ hasText: /^(finch|wren|heron)$/ }),
  ).toHaveCount(0);

  await frame.getByRole("tab", { name: "GitHub" }).click();
  await expect(settingsTab(page, "Site")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("confirms GitHub disconnect and undoes it in one step", async ({
  page,
}) => {
  await openSection(page, "Site", "Connections");
  const account = group(page, "Connections");
  await account.getByRole("button", { name: "Connect GitHub" }).click();
  const picks = await openConnectionSheet(page, "Projects on your tab");
  await picks.getByRole("checkbox", { name: "heron" }).check();
  await picks.getByRole("button", { name: "Close" }).click();
  await account.getByRole("button", { name: "Disconnect" }).click();
  await expect(account.getByText("Connected as robin")).toBeVisible();
  await expect(
    preview(page).getByRole("tab", { name: "GitHub" }),
  ).toBeVisible();
  const sheet = page.getByRole("dialog", {
    name: "Disconnect GitHub?",
  });
  const stay = sheet.getByRole("button", { name: "Stay connected" });
  await expect(stay).toBeFocused();
  await stay.click();
  const entry = account.getByRole("button", { name: "Disconnect" });
  await expect(entry).toBeFocused();
  await expect(account.getByText("Connected as robin")).toBeVisible();
  await entry.click();
  await sheet.getByRole("button", { name: "Yes, disconnect" }).click();
  await expect(picks.getByRole("checkbox")).toHaveCount(0);
  await expect(
    preview(page).getByRole("tab", { name: "GitHub" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(
    account.getByRole("switch", { name: "GitHub tab" }),
  ).toBeChecked();
  await expect(account.getByText("Connected as robin")).toBeVisible();
  await openConnectionSheet(page, "Projects on your tab");
  await expect(
    picks.getByRole("checkbox", { name: "heron" }),
  ).toBeChecked();
});

test("shows an outage without a connect button", async ({ page }) => {
  await page.route(`${APP}/api/site`, async (route) => {
    const res = await route.fetch();
    await route.fulfill({
      response: res,
      json: {
        ...(await res.json()),
        changed: false,
        github: { state: "unavailable" },
      },
    });
  });
  await page.reload();
  await openSection(page, "Site", "Connections");
  const panel = group(page, "Connections");
  await expect(panel.getByRole("alert")).toHaveText(
    "GitHub does not answer right now.",
  );
  const connect = panel.getByRole("button", { name: "Connect GitHub" });
  await expect(connect).toHaveCount(0);
});

test("retries a repository outage and shows an empty list", async ({
  page,
}) => {
  let fail = true;
  await page.route(CALENDAR_URL, (route) => {
    const req = route.request();
    const login = req.headers()[GITHUB_LOGIN_HEADER];
    if (
      req.frame() === page.mainFrame() &&
      login !== undefined &&
      fail
    ) {
      fail = false;
      return route.fulfill({ status: 503 });
    }
    return route.fulfill({
      json: { ...snapshot, projects: { repos: [], limited: false } },
    });
  });
  await openSection(page, "Site", "Connections");
  await group(page, "Connections")
    .getByRole("button", { name: "Connect GitHub" })
    .click();
  const picks = await openConnectionSheet(page, "Projects on your tab");
  await expect(picks.getByRole("alert")).toHaveText(
    "GitHub does not answer right now.",
  );
  await picks.getByRole("button", { name: "Try again" }).click();
  await expect(picks.getByText("No projects yet")).toBeVisible();
  await expect(picks.getByRole("alert")).toHaveCount(0);
});

function measureTabFit(el: Element) {
  const root = el.ownerDocument.documentElement;
  const fit = [...el.querySelectorAll("button")].map((tab) => {
    const rect = tab.getBoundingClientRect();
    return (
      rect.left >= 0 &&
      rect.right <= root.clientWidth &&
      rect.height >= 44 &&
      rect.width >= 44 &&
      tab.scrollWidth <= tab.clientWidth
    );
  });
  return [
    el.ownerDocument.defaultView?.innerWidth,
    root.scrollWidth <= root.clientWidth,
    ...fit,
  ];
}

test("shows project results from a full response", async ({ page }) => {
  const repos = Array.from({ length: 100 }, (_, i) =>
    githubRepo(`project-${i}`),
  );
  await page.route(CALENDAR_URL, (route) =>
    route.fulfill({
      json: { ...snapshot, projects: { repos, limited: true } },
    }),
  );
  await openSection(page, "Site", "Connections");
  const reply = page.waitForResponse(CALENDAR_URL);
  await group(page, "Connections")
    .getByRole("button", { name: "Connect GitHub" })
    .click();
  expect((await reply).status()).toBe(200);
  const panel = preview(page).getByRole("tabpanel", { name: "GitHub" });
  await expect(
    panel.getByRole("link", { name: /^project-/ }),
  ).toHaveCount(6);
  await expect(panel.getByText("total stars")).toHaveCount(0);

  const sheet = await openConnectionSheet(
    page,
    "Add projects as posts",
  );
  await expect(
    sheet.getByText("Shows your 100 most recent projects."),
  ).toBeVisible();
  await sheet
    .getByRole("checkbox", { name: /^project-99\b/ })
    .scrollIntoViewIfNeeded();
  await expect(sheet.getByRole("heading")).toBeInViewport();
  expect(
    await sheet.evaluate(
      (el) => el.getBoundingClientRect().height / window.innerHeight,
    ),
  ).toBeLessThanOrEqual(0.9);
  await sheet.getByRole("textbox", { name: "Search" }).fill("no-match");
  await expect(sheet.getByText("Nothing matches.")).toBeVisible();
});

test("fits three visitor tabs at 320 pixels in both top bars", async ({
  page,
}) => {
  await page.route(CALENDAR_URL, (route) =>
    route.fulfill({
      json: {
        ...snapshot,
        calendar: {
          total: 2329,
          from: "2025-12-21",
          days: Array.from({ length: 365 }, (_, i) => i % 5),
        },
      },
    }),
  );
  await page.locator("iframe").evaluate((el: HTMLIFrameElement) => {
    el.style.inlineSize = "320px";
  });
  const frame = preview(page);
  await openSection(page, "Site", "Connections");
  await group(page, "Connections")
    .getByRole("button", { name: "Connect GitHub" })
    .click();

  for (const mode of ["Name", "Tabs only"]) {
    await openSection(page, "Look", "Page");
    await group(page, "Page").getByText(mode, { exact: true }).click();
    await expect(
      group(page, "Page").getByRole("radio", { name: mode }),
    ).toBeChecked();
    await page.getByRole("button", { name: "Close settings" }).click();
    const bar = frame.getByRole("tablist");
    await expect(bar.getByRole("tab")).toHaveCount(3);
    const cls = mode === "Name" ? "name" : "tabs-only";
    await expect(bar.locator("..")).toHaveClass(
      new RegExp(`\\b${cls}\\b`),
    );
    await bar.getByRole("tab", { name: "GitHub" }).click();
    await expect(group(page, "Connections")).toBeVisible();
    await expect(
      frame.getByRole("tabpanel", { name: "GitHub" }),
    ).toBeVisible();
    await expect
      .poll(() => bar.evaluate(measureTabFit))
      .toEqual([320, true, true, true, true]);
    const graph = frame.getByRole("img", { name: /2,329 GitHub/ });
    await expect(graph).toBeVisible();
    await expect(graph.locator(".week:visible")).toHaveCount(26);
    const fits = await graph.evaluate(
      (el) => el.scrollWidth <= el.clientWidth,
    );
    expect(fits).toBe(true);
  }
});
