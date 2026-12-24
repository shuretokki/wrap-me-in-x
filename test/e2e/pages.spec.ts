import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// rule numbers come from https://checklists.opquast.com/en/web-quality-assurance/
const PAGES = ["/", "/privacy", "/404"];
const LIVE = "https://robin.example";

test.beforeEach(({ page: _ }, info) => {
  test.skip(
    !["desktop", "narrow-touch"].includes(info.project.name),
    "One wide and one narrow screen cover these pages.",
  );
});

for (const path of PAGES) {
  test(`opquast 3, 104, 130, 155, 193, 200, 232, 234: ${path}`, async ({
    page,
  }) => {
    const blocked: Array<string> = [];
    page.on("console", (msg) => {
      if (/content security policy/i.test(msg.text())) {
        blocked.push(msg.text());
      }
    });
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page).toHaveTitle(/Robin Example/);
    await expect(page.locator("meta[charset]")).toHaveCount(1);
    await expect(page.locator('meta[name="description"]')).toHaveCount(
      1,
    );
    await expect(
      page.locator('link[rel="icon"]').first(),
    ).toBeAttached();
    await expect(
      page.locator('meta[name="viewport"]'),
    ).not.toHaveAttribute("content", /maximum-scale|user-scalable/);
    await expect(page.locator("h1")).toHaveCount(1);
    if (path !== "/") {
      const home = page.locator('header a[href="/"]');
      await expect(home).toHaveText(/Robin Example/);
    }
    const plain = await page
      .locator('[src^="http:"], [href^="http:"]')
      .evaluateAll(
        (els, own) =>
          els.filter((el) => !el.outerHTML.includes(own)).length,
        new URL(page.url()).origin,
      );
    expect(plain).toBe(0);
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page.locator("#content")).toBeFocused();
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(violations.map(({ id }) => id)).toEqual([]);
    expect(blocked).toEqual([]);
  });
}

test("opquast 15 and 112: home leads to privacy and a contact", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("footer .key").first()).toBeAttached();
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page).toHaveURL("/privacy");
  await expect(
    page.getByRole("heading", { name: "Privacy", level: 1 }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Robin Example" }).click();
  await expect(page.locator("#profile-name")).toBeVisible();
});

test("opquast 220: a sitemap lists every page", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain(`Sitemap: ${LIVE}/sitemap.xml`);
  const map = await (await request.get("/sitemap.xml")).text();
  const listed = [...map.matchAll(/<loc>([^<]+)</g)].map(
    ([, url]) => url,
  );
  expect(listed).toEqual([`${LIVE}/`, `${LIVE}/privacy`]);
  const notes = await (await request.get("/llms.txt")).text();
  expect(notes).toMatch(/^# Robin Example\n/);
});

test("shares a picture and one main address", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    `${LIVE}/`,
  );
  const image = await page
    .locator('meta[property="og:image"]')
    .getAttribute("content");
  expect(image).toMatch(/^https:\/\/robin\.example\/media\//);
  const file = await request.get((image ?? "").replace(LIVE, ""));
  expect(file.ok()).toBe(true);
  await page.goto("/404");
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex",
  );
});
