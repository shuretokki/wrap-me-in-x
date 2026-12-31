import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { imageDimensionsFromData } from "image-dimensions";

// rule numbers come from https://checklists.opquast.com/en/web-quality-assurance/
const PAGES = ["/", "/privacy", "/404"];
const LIVE = "https://robin.example";

test.beforeEach(({ page: _ }, info) => {
  test.skip(
    !["desktop", "narrow-touch"].includes(info.project.name),
    "One wide and one narrow screen cover these pages.",
  );
});

test("groups post links and copy action at start", async ({ page }) => {
  await page.goto("/");
  const row = page
    .getByRole("article", { name: "air-watch" })
    .locator(".actions");
  await expect(row.getByRole("link")).toHaveCount(2);
  await expect(row.getByRole("button")).toBeVisible();
  const gaps = await row.evaluate((el) => {
    const start = el.getBoundingClientRect().left;
    const gap = Number.parseFloat(getComputedStyle(el).columnGap);
    let end = start;
    return Array.from(el.children, (child) => {
      const rect = child.getBoundingClientRect();
      const offset = rect.left - start;
      const delta = Math.min(
        Math.abs(offset),
        Math.abs(rect.left - end - gap),
      );
      end = rect.right;
      return delta;
    });
  });
  expect(Math.max(...gaps)).toBeLessThan(1);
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

test("opquast 112: home leads to a contact, privacy leads home", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("footer .key").first()).toBeAttached();
  await expect(page.locator('a[href$="/privacy"]')).toHaveCount(0);
  await page.goto("/privacy");
  await expect(
    page.getByRole("heading", { name: "Privacy", level: 1 }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Robin Example" }).click();
  await expect(page.locator("#profile-name")).toBeVisible();
});

test("opquast 220: a sitemap lists every page", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain(`Sitemap: ${LIVE}/sitemap.xml`);
  expect(robots).toContain("Content-Signal: search=yes, ai-train=no");
  expect(robots).toContain("Disallow: /\nAllow: /about.txt$\n");
  const map = await (await request.get("/sitemap.xml")).text();
  const listed = [...map.matchAll(/<loc>([^<]+)</g)].map(
    ([, url]) => url,
  );
  expect(listed).toEqual([
    `${LIVE}/`,
    `${LIVE}/privacy`,
    `${LIVE}/about.txt`,
  ]);
  const about = await request.get("/about.txt");
  expect(about.ok()).toBe(true);
  const words = await about.text();
  expect(words).toMatch(/^Robin Example\n\n[^\n]+\n\n/);
  expect(words).toContain(`\n\n${LIVE}/\n`);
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
  const tag = page.locator('head script[type="application/ld+json"]');
  const json = await tag.textContent();
  expect(JSON.parse(json ?? "null")).toMatchObject({
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: "Robin Example",
      sameAs: ["https://example.com/robin"],
    },
  });
  const image = await page
    .locator('meta[property="og:image"]')
    .getAttribute("content");
  expect(image).toMatch(/^https:\/\/robin\.example\/media\//);
  const file = await request.get((image ?? "").replace(LIVE, ""));
  expect(file.ok()).toBe(true);
  expect(file.headers()["content-type"]).toBe("image/jpeg");
  expect(imageDimensionsFromData(await file.body())).toMatchObject({
    type: "jpeg",
    width: 1200,
    height: 630,
  });
  for (const [prop, val] of Object.entries({
    type: "image/jpeg",
    width: "1200",
    height: "630",
  })) {
    await expect(
      page.locator(`meta[property="og:image:${prop}"]`),
    ).toHaveAttribute("content", val);
  }
  await page.goto("/404");
  await expect(tag).toHaveCount(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex",
  );
});
