import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { githubRepo } from "./github";

const STUDIO_URL = "http://127.0.0.1:4175/";
const preview = (page: Page) => page.frameLocator("iframe");
const group = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const part = (page: Page, name: string) =>
  page.locator("details").filter({
    has: page.locator("summary").filter({ hasText: name }),
  });
const settings = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Settings" })
    .getByRole("button", { name, exact: true });

test.beforeEach(async ({ page }, info) => {
  test.skip(
    info.project.name !== "desktop",
    "Use a wide studio panel.",
  );
  const headers = { "access-control-allow-origin": "*" };
  await page.route("https://api.github.com/users/robin", (route) =>
    route.fulfill({ headers, json: { followers: 5, following: 3 } }),
  );
  await page.route(
    "https://api.github.com/users/robin/repos?*",
    (route) =>
      route.fulfill({
        headers,
        json: [
          githubRepo("finch", {
            homepage: "https://example.com/finch",
          }),
          githubRepo("wren", { homepage: "http://example.com/wren" }),
          githubRepo("heron"),
        ],
      }),
  );
  await page.route(
    "https://api.github.com/users/robin/events/public?*",
    (route) => route.fulfill({ headers, json: [] }),
  );
  await page.goto(STUDIO_URL);
  await expect(preview(page).locator("#profile-name")).toBeVisible();
});

test("chooses featured projects and imports three posts in one undo", async ({
  page,
}) => {
  const frame = preview(page);
  await expect(frame.getByRole("tab", { name: "GitHub" })).toHaveCount(
    0,
  );
  await settings(page, "Integrations").click();
  const bar = page.getByRole("navigation", { name: "Settings" });
  expect(
    await bar
      .getByRole("button")
      .evaluateAll((all) =>
        all.every((el) => el.scrollWidth <= el.clientWidth),
      ),
  ).toBe(true);
  const account = group(page, "GitHub");
  await account.getByLabel("GitHub user name").fill("robin");
  await expect(account.getByLabel("Show a GitHub tab")).toBeChecked();
  const panel = frame.getByRole("tabpanel", { name: "GitHub" });
  await expect(
    panel.getByText("Nothing public in the last 30 days."),
  ).toBeVisible();

  const projects = part(page, "Projects on your tab");
  await projects.locator("summary").click();
  await projects
    .getByRole("button", { name: "Choose projects" })
    .click();
  await projects.getByRole("checkbox", { name: "heron" }).check();
  await projects.getByRole("checkbox", { name: "finch" }).check();
  const featured = panel.getByRole("region", { name: "Projects" });
  await expect(featured.locator("strong")).toHaveText([
    "heron",
    "finch",
  ]);

  const imports = part(page, "Add projects as posts");
  await imports.locator("summary").click();
  await imports
    .getByRole("button", { name: "Find my projects" })
    .click();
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

  await settings(page, "Work").click();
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
  await expect(settings(page, "Integrations")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(account.getByLabel("GitHub user name")).toBeFocused();
});

test("forgets chosen projects of an earlier account", async ({
  page,
}) => {
  await settings(page, "Integrations").click();
  const account = group(page, "GitHub").getByLabel("GitHub user name");
  await account.fill("robin");
  const projects = part(page, "Projects on your tab");
  await projects.locator("summary").click();
  await projects
    .getByRole("button", { name: "Choose projects" })
    .click();
  await projects.getByRole("checkbox", { name: "heron" }).check();
  await account.fill("wren");
  await expect(projects.getByRole("checkbox")).toHaveCount(0);
  await expect(
    group(page, "GitHub").getByLabel("Show a GitHub tab"),
  ).toBeChecked();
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

test("keeps a full project page when activity fails", async ({
  page,
}) => {
  const headers = { "access-control-allow-origin": "*" };
  const repos = Array.from({ length: 100 }, (_, i) =>
    githubRepo(`project-${i}`),
  );
  await page.route(
    "https://api.github.com/users/robin/repos?*",
    (route) => route.fulfill({ headers, json: repos }),
  );
  await page.route(
    "https://api.github.com/users/robin/events/public?*",
    (route) => route.fulfill({ headers, status: 403, json: {} }),
  );
  await settings(page, "Integrations").click();
  await group(page, "GitHub")
    .getByLabel("GitHub user name")
    .fill("robin");
  const panel = preview(page).getByRole("tabpanel", { name: "GitHub" });
  const feed = panel.getByRole("region", { name: "Recent activity" });
  await expect(feed.getByRole("status")).toHaveText(
    "Activity does not load right now.",
  );
  await expect(
    panel.getByRole("link", { name: /^project-/ }),
  ).toHaveCount(6);
  await expect(panel.getByText("total stars")).toHaveCount(0);

  const imports = part(page, "Add projects as posts");
  await imports.locator("summary").click();
  await imports
    .getByRole("button", { name: "Find my projects" })
    .click();
  await expect(
    imports.getByText("Shows your 100 most recent projects."),
  ).toBeVisible();
});

test("fits three visitor tabs at 320 pixels in both top bars", async ({
  page,
}) => {
  await page.locator("iframe").evaluate((el: HTMLIFrameElement) => {
    el.style.inlineSize = "320px";
  });
  const frame = preview(page);
  await settings(page, "Integrations").click();
  await group(page, "GitHub")
    .getByLabel("GitHub user name")
    .fill("robin");

  for (const mode of ["Name", "Tabs only"]) {
    await settings(page, "Look").click();
    await group(page, "Layout")
      .getByText(mode, { exact: true })
      .click();
    await expect(
      group(page, "Layout").getByRole("radio", { name: mode }),
    ).toBeChecked();
    const bar = frame.getByRole("tablist");
    await expect(bar.getByRole("tab")).toHaveCount(3);
    const cls = mode === "Name" ? "name" : "tabs-only";
    await expect(bar.locator("..")).toHaveClass(
      new RegExp(`\\b${cls}\\b`),
    );
    await bar.getByRole("tab", { name: "GitHub" }).click();
    await expect(
      frame.getByRole("tabpanel", { name: "GitHub" }),
    ).toBeVisible();
    await expect
      .poll(() => bar.evaluate(measureTabFit))
      .toEqual([320, true, true, true, true]);
  }
});
