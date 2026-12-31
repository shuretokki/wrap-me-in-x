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

const MIN_TARGET_PX = 24;
const MIN_STUDIO_TARGET_PX = 44;
const MIN_INPUT_FONT_PX = 16;
const TYPED =
  "input:not([type=file], [type=radio], [type=checkbox], [type=range], [type=color]), textarea, select";

test.beforeEach(({ page: _ }, info) => {
  test.skip(
    info.project.name !== "narrow-touch",
    "These rules are about touch screens.",
  );
});

const smallTargets = (page: Page, min: number) =>
  page
    .locator(
      "button, a[href], label:has(input), summary, input, textarea, select",
    )
    .evaluateAll(
      (els, size) =>
        els
          .filter((el) => {
            const box = el.getBoundingClientRect();
            const { width } = box;
            // a tap on a field's label counts as a tap on this field.
            const [label] = document.querySelectorAll(
              `label[for="${el.id}"]`,
            );
            const height =
              box.height + (label?.getBoundingClientRect().height ?? 0);
            const labelled = el.matches("label input");
            // links inside a sentence follow their line height.
            const inline = getComputedStyle(el).display === "inline";
            return (
              el.checkVisibility({ visibilityProperty: true }) &&
              !inline &&
              !labelled &&
              width > 1 &&
              (width < size || height < size)
            );
          })
          .map((el) => el.outerHTML.slice(0, 120)),
      min,
    );

const overflow = (page: Page) =>
  page
    .locator("html, .content")
    .evaluateAll((els) =>
      Math.max(...els.map((el) => el.scrollWidth - el.clientWidth)),
    );

test("fits a site to a narrow screen with room to tap", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#profile-name")).toBeVisible();
  expect(await overflow(page)).toBe(0);
  await expectTargetSizes(
    () => smallTargets(page, MIN_TARGET_PX),
    "Page targets",
  );
});

async function openAll(list: Locator) {
  for (const el of await list.all()) {
    await el.click();
  }
}

const smallText = (page: Page) =>
  page.locator(TYPED).evaluateAll(
    (els, size) =>
      els
        .filter((el) => el.checkVisibility())
        .map((el) => Number.parseFloat(getComputedStyle(el).fontSize))
        .filter((px) => px < size),
    MIN_INPUT_FONT_PX,
  );

async function expectSettingsFit(page: Page, name: string) {
  const more = ".content details:not([open]) > summary:visible";
  await openAll(page.locator(more));
  expect(await overflow(page), `${name} width`).toBe(0);
  await expectTargetSizes(
    () => smallTargets(page, MIN_STUDIO_TARGET_PX),
    `${name} targets`,
  );
  expect(await smallText(page), `${name} text`).toEqual([]);
}

for (const tab of ["Profile", "Look", "Site"]) {
  test(`fits our ${tab} settings to fingers`, async ({ page }) => {
    await page.goto("http://127.0.0.1:4175/");
    await expect(
      page.frameLocator("iframe").locator("#profile-name"),
    ).toBeVisible();
    await settingsTab(page, tab).click();
    const rows = sectionRows(page, tab).getByRole("button");
    await expect(rows.first()).toBeVisible();
    const names = await rows.evaluateAll((els) =>
      els.map((el) => el.getAttribute("aria-label") ?? ""),
    );
    for (const name of names) {
      await openSection(page, tab, name);
      await expectSettingsFit(page, name);
    }
  });
}

test("fits our Work settings to fingers", async ({ page }) => {
  await page.goto("http://127.0.0.1:4175/");
  await openWorkList(page);
  await expectSettingsFit(page, "Work");
  await openWork(page);
  await expectSettingsFit(page, "Post");
  for (const name of [
    "Media",
    "Thread",
    "Links",
    "Details",
  ] satisfies Array<"Media" | "Thread" | "Links" | "Details">) {
    await openWork(page, { section: name });
    await expectSettingsFit(page, name);
  }
});

test("keeps field controls at 44 px without counting labels", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4175/");
  await openSection(page, "Profile", "Name and bio");
  await expect(
    page.getByRole("textbox", { name: "Name", exact: true }),
  ).toHaveCSS("height", "44px");
  await openSection(page, "Profile", "Facts");
  await expect(
    page.getByRole("combobox", { name: "Country" }),
  ).toHaveCSS("height", "44px");
  await openWork(page);
  await expect(page.locator('[data-field="date"]')).toHaveCSS(
    "height",
    "44px",
  );
});

test("shows a footer in our preview while its settings are open", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4175/");
  const preview = page.frameLocator("iframe");
  await expect(preview.locator("#profile-name")).toBeVisible();
  await openSection(page, "Profile", "Footer");
  await expect(preview.locator("footer .title")).toBeInViewport();
});

test("keeps a long button clear of a profile picture", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4175/");
  const preview = page.frameLocator("iframe");
  await expect(preview.locator("#profile-name")).toBeVisible();
  await openSection(page, "Profile", "Links and button");
  await page
    .locator('[data-field="action-text"]')
    .fill("Commission me ok");
  const link = preview.locator(".action a");
  await expect(link).toHaveAccessibleName(/Commission/);
  const face = await preview.locator(".face").first().boundingBox();
  const box = await link.boundingBox();
  expect(box?.x).toBeGreaterThan((face?.x ?? 0) + (face?.width ?? 0));
});

test("swipes between pictures and projects", async ({ page }) => {
  await page.goto("/");
  await page.locator("article button").first().click();
  const dialog = page.locator("dialog");
  const title = dialog.locator("h2");
  const bar = dialog.getByRole("navigation", { name: "Projects" });
  await expect(bar).toHaveCSS("opacity", "1");
  const first = await title.textContent();
  const touch = await page.context().newCDPSession(page);
  const swipe = async (x: number, y: number) => {
    const start = { x: 160, y: 300 };
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [start],
    });
    for (const share of [0.2, 0.5, 0.8, 1]) {
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [
          { x: start.x + x * share, y: start.y + y * share },
        ],
      });
    }
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  };
  await swipe(0, -140);
  await expect(title).not.toHaveText(first ?? "");
  await expect(dialog.locator("button.picture")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await swipe(0, 140);
  await expect(title).toHaveText(first ?? "");
  await swipe(-140, 0);
  await expect(title).toHaveText(first ?? "");
});

test("picks a colour with a finger and keeps its panel still", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4175/");
  await expect(
    page.frameLocator("iframe").locator("#profile-name"),
  ).toBeVisible();
  await openSection(page, "Look", "Colours");
  await page.getByText("Custom colours").click();
  const row = page.locator('[data-field="light-accent"]');
  await row.click();
  const area = page.locator(".wrapper .picker").first();
  await area.scrollIntoViewIfNeeded();
  const panel = page.locator(".content");
  const before = await panel.evaluate((el) => el.scrollTop);
  const code = await row.locator("code").textContent();
  const { x, y } = await area.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return {
      x: rect.x + rect.width / 2,
      y: rect.y + rect.height * 0.8,
    };
  });
  const touch = await page.context().newCDPSession(page);
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  for (const up of [10, 25, 40, 60]) {
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: y - up }],
    });
  }
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(row.locator("code")).not.toHaveText(code ?? "");
  expect(await panel.evaluate((el) => el.scrollTop)).toBe(before);
});

test("keeps every button on screen while something needs a fix", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4175/");
  await expect(
    page.frameLocator("iframe").locator("#profile-name"),
  ).toBeVisible();
  await openSection(page, "Profile", "Name and bio");
  await page.locator('[data-field="bio"]').fill("");
  await page.getByRole("button", { name: /^1 to fix/ }).click();
  await expect(page.getByText("One thing to fix")).toBeInViewport();
  const wide = await page
    .locator(".studio > header, dialog[open]")
    .evaluateAll((els) =>
      els.map((el) => el.scrollWidth - el.clientWidth),
    );
  expect(wide).toEqual([0, 0]);
});
