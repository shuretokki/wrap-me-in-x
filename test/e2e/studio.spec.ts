import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

const PICTURE = fileURLToPath(
  new URL("../../static/media/banner.webp", import.meta.url),
);

test.beforeEach(async ({ page }, info) => {
  test.skip(
    !["desktop", "narrow-touch"].includes(info.project.name),
    "One wide and one narrow screen cover our panel.",
  );
  await page.goto("http://127.0.0.1:4175/");
  await expect(preview(page).locator("#profile-name")).toBeVisible();
});

const preview = (page: Page) => page.frameLocator("iframe");
const press = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).first().click();
const field = (page: Page, name: string) =>
  page.locator(`[data-field="${name}"]`);
const places = (list: Locator) =>
  list.evaluateAll((els) => {
    const boxes = els.map((el) => el.getBoundingClientRect());
    const start = boxes[0]?.left ?? 0;
    return boxes.map(({ left, width }) => [left - start, width]);
  });

test("edits what a visitor taps and keeps a draft", async ({
  page,
}) => {
  await preview(page).locator(".bio").click();
  await field(page, "bio").fill("Paints boats.");
  await expect(preview(page).locator(".bio")).toHaveText(
    "Paints boats.",
  );
  await expect(page.getByRole("status").first()).toHaveText("Saved");
  const button = page.getByRole("button", { name: "Dark theme" });
  const log = await button.evaluateHandle((el) => {
    const seen: Array<[string, number]> = [];
    const state = document.querySelector('[role="status"]');
    const note = () => {
      const { left } = el.getBoundingClientRect();
      seen.push([state?.textContent.trim() ?? "", left]);
    };
    note();
    if (state !== null) {
      new MutationObserver(note).observe(state, {
        characterData: true,
        childList: true,
        subtree: true,
      });
    }
    return seen;
  });
  await page.getByLabel("Name", { exact: true }).press("End");
  await page.keyboard.type("!");
  await expect
    .poll(async () => {
      const seen = await log.jsonValue();
      return seen.map(([text]) => text).join(" ");
    })
    .toMatch(/Saving….*Saved$/);
  const spots = (await log.jsonValue()).map(([, left]) => left);
  expect(new Set(spots).size).toBe(1);
  await page.reload();
  await expect(preview(page).locator(".bio")).toHaveText(
    "Paints boats.",
  );
  await preview(page).locator(".bio").click();
  await field(page, "bio").fill("");
  await expect(
    page.locator(".content").getByText("Say in one line"),
  ).toBeVisible();
  await expect(preview(page).locator(".bio")).toHaveText(
    "Paints boats.",
  );
  await press(page, "Undo");
  await expect(field(page, "bio")).toHaveValue("Paints boats.");
});

test("starts a post with an empty picture and checks it", async ({
  page,
}) => {
  await press(page, "Work");
  await press(page, "Add post");
  await page.getByRole("menuitem", { name: "Project" }).click();
  const post = preview(page).locator("article").first();
  await expect(post.locator("h2")).toHaveText("New post");
  await expect(post.getByRole("button", { name: /^Open/ })).toHaveCount(
    1,
  );
  await field(page, "text").fill("");
  await field(page, "title").fill("");
  await expect(
    page
      .locator(".content")
      .getByText("Add a title, text, a picture, or a player."),
  ).toBeVisible();
  await field(page, "text").fill("A poster.");
});

test("keeps every control in place while it is active", async ({
  page,
}) => {
  await press(page, "Look");
  const dock = page.locator(".tabs button");
  const strip = page.locator(".strip button");
  const before = [await places(dock), await places(strip)];
  for (const el of await strip.all()) {
    if (await el.isVisible()) {
      await el.click();
      expect([await places(dock), await places(strip)]).toEqual(before);
    }
  }
  await page.evaluate(() => window.scrollTo(0, 500));
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("changes colours and closes with a back button", async ({
  page,
}, info) => {
  await press(page, "Look");
  await page.getByText("Green", { exact: true }).click();
  await expect(preview(page).locator(".bio + .facts a")).toHaveCSS(
    "color",
    "rgb(35, 113, 63)",
  );
  if (info.project.name === "narrow-touch") {
    const panel = page.locator(".content");
    await expect(panel).toBeVisible();
    await page.goBack();
    await expect(panel).toBeHidden();
  }
});

test("keeps an edit when a page closes right away", async ({
  page,
}) => {
  await preview(page).locator(".handle").click();
  await field(page, "handle").fill("sailor");
  await page.reload();
  await expect(preview(page).locator(".handle")).toHaveText("@sailor");
});

test("cuts a background picture and keeps chosen colours", async ({
  page,
}, info) => {
  await press(page, "Look");
  await page.getByText("Pink", { exact: true }).click();
  if (info.project.name === "narrow-touch") {
    await press(page, "Background");
  }
  const group = page.getByRole("region", { name: "Background" });
  await group.locator("input[type=file]").setInputFiles(PICTURE);
  const crop = group.getByRole("group", { name: /^Position/ });
  await expect(crop).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await group.getByRole("button", { name: "Use picture" }).click();
  await expect(
    group.getByRole("button", { name: "Change image" }),
  ).toBeFocused();
  await expect(preview(page).locator("img").first()).toHaveAttribute(
    "src",
    /^data:image\/webp/,
  );
  await expect(preview(page).locator(".bio + .facts a")).toHaveCSS(
    "color",
    "rgb(179, 36, 90)",
  );
});

test("adds pictures to a post chosen before they load", async ({
  page,
}, info) => {
  await press(page, "Work");
  if (info.project.name === "narrow-touch") {
    await press(page, "Pictures");
  }
  const files = page.locator("input[type=file][multiple]");
  await files.setInputFiles([PICTURE, PICTURE]);
  await page.locator('ul[aria-label="Posts"] li').last().click();
  const posts = preview(page).locator("article");
  const tiles = { name: /^Open/ };
  await expect(posts.first().getByRole("button", tiles)).toHaveCount(3);
  await expect(posts.last().getByRole("button", tiles)).toHaveCount(1);
});
