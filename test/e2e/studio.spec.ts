import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import {
  expectTargetSizes,
  openSection,
  openWork,
  openWorkList,
  sectionRows,
  settingsTab,
} from "./studio-settings";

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

test("shows only Connections in a folder studio", async ({ page }) => {
  await openSection(page, "Site", "Connections");
  await press(page, "Back to Site");
  const rows = sectionRows(page, "Site").getByRole("button");
  await expect(rows).toHaveCount(1);
  await expect(rows).toHaveAccessibleName("Connections");
});

test("keeps visible Studio buttons at least 44 px high", async ({
  page,
}) => {
  const buttons = page.locator(
    '.studio :is(button, [role="button"], a[data-kind]):visible',
  );
  const shortButtons = () =>
    buttons.evaluateAll((els) =>
      els
        .filter((el) => el.getBoundingClientRect().height < 44)
        .map((el) => el.getAttribute("aria-label") ?? el.textContent),
    );
  const check = async () => {
    await expect(buttons.first()).toBeVisible();
    await expectTargetSizes(shortButtons, "Studio button heights");
  };

  await check();
  await openWorkList(page);
  await check();
  await press(page, "Add post");
  await page.getByRole("menuitem", { name: "Project" }).click();
  await check();
  await press(page, "Remove post");
  await expect(page.getByRole("dialog")).toBeVisible();
  await check();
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
  await openWorkList(page);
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
  await settingsTab(page, "Look").click();
  const tabs = page
    .getByRole("navigation", { name: "Settings" })
    .getByRole("button");
  const rows = sectionRows(page, "Look").getByRole("button");
  await expect(rows.first()).toBeVisible();
  const before = [await places(tabs), await places(rows)];
  const names = await rows.evaluateAll((els) =>
    els.map((el) => el.getAttribute("aria-label") ?? ""),
  );
  for (const name of names) {
    await openSection(page, "Look", name);
    expect(await places(tabs)).toEqual(before[0]);
    await page.getByRole("button", { name: "Back to Look" }).click();
    await expect(sectionRows(page, "Look")).toBeVisible();
    expect([await places(tabs), await places(rows)]).toEqual(before);
  }
  await page.evaluate(() => window.scrollTo(0, 500));
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("changes colours and goes up one level with browser Back", async ({
  page,
}) => {
  const tab = settingsTab(page, "Look");
  const row = sectionRows(page, "Look").getByRole("button", {
    name: "Colours",
  });
  await openSection(page, "Look", "Colours");
  const card = page.getByRole("complementary", {
    name: "Studio settings",
  });
  await expect(
    card.getByRole("heading", { name: "Colours" }),
  ).toBeFocused();
  await expect(
    page.getByRole("region", { name: "Fonts" }),
  ).toBeHidden();
  await page.getByText("Green", { exact: true }).click();
  await expect(preview(page).locator(".bio + .facts a")).toHaveCSS(
    "color",
    "rgb(35, 113, 63)",
  );
  await page.goBack();
  await expect(row).toBeFocused();
  await page.goBack();
  await expect(card).toBeHidden();
  await expect(tab).toBeFocused();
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
}) => {
  await openSection(page, "Look", "Colours");
  await page.getByText("Pink", { exact: true }).click();
  await openSection(page, "Look", "Background");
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
}) => {
  await openWork(page, { section: "Media" });
  const files = page.locator("input[type=file][multiple]");
  await files.setInputFiles([PICTURE, PICTURE]);
  await openWork(page, { post: 2 });
  const posts = preview(page).locator("article");
  const tiles = { name: /^Open/ };
  await expect(posts.first().getByRole("button", tiles)).toHaveCount(3);
  await expect(posts.last().getByRole("button", tiles)).toHaveCount(1);
});

test("dismisses settings and hides their tabs in visitor mode", async ({
  page,
}, info) => {
  const tab = settingsTab(page, "Profile");
  const card = page.getByRole("complementary", {
    name: "Studio settings",
  });
  const mode = page.getByRole("button", { name: "Use as a visitor" });
  const row = sectionRows(page, "Profile").getByRole("button", {
    name: "Facts",
  });
  await tab.press("Enter");
  await expect(
    card.getByRole("heading", { name: "Profile" }),
  ).toBeFocused();
  await row.press("Enter");
  await card.getByRole("button", { name: "Back to Profile" }).click();
  await expect(row).toBeFocused();
  if (info.project.name === "narrow-touch") {
    await tab.tap();
  } else {
    await tab.click();
  }
  await expect(card).toBeHidden();
  await openSection(page, "Profile", "Facts");
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await expect(tab).toBeFocused();
  await openSection(page, "Profile", "Facts");
  await mode.click();
  await expect(card).toBeHidden();
  await expect(tab).toBeHidden();
  await expect(mode).toBeFocused();
  await mode.click();
  await expect(tab).toBeVisible();
  await expect(card).toBeHidden();
  await settingsTab(page, "Site").click();
  const rows = sectionRows(page, "Site").getByRole("button");
  await expect(rows).toHaveCount(1);
  await expect(rows).toHaveAccessibleName("Connections");
  await card.getByRole("button", { name: "Close settings" }).click();
  await expect(card).toBeHidden();
});

test("opens directly from preview and returns to its tab list", async ({
  page,
}) => {
  const bio = preview(page).locator(".bio");
  const close = page.getByRole("button", { name: "Close settings" });
  await bio.click();
  await expect(field(page, "bio")).toBeVisible();
  const rows = sectionRows(page, "Profile");
  await page.goBack();
  await expect(rows).toBeVisible();
  await page.goBack();
  await expect(close).toBeHidden();

  await bio.click();
  await page.getByRole("button", { name: "Back to Profile" }).click();
  await expect(
    rows.getByRole("button", { name: "Name and bio" }),
  ).toBeFocused();
  await openSection(page, "Profile", "Facts");
  await settingsTab(page, "Look").click();
  await expect(sectionRows(page, "Look")).toBeVisible();
  await page.goBack();
  await expect(close).toBeHidden();
});
