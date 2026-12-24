import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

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
            const { width, height } = el.getBoundingClientRect();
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
  expect(await smallTargets(page, MIN_TARGET_PX)).toEqual([]);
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

for (const tab of ["Profile", "Work", "Look"]) {
  test(`fits our ${tab} settings to fingers`, async ({ page }) => {
    await page.goto("http://127.0.0.1:4175/");
    await expect(
      page.frameLocator("iframe").locator("#profile-name"),
    ).toBeVisible();
    await page.getByRole("button", { name: tab, exact: true }).click();
    for (const group of await page.locator(".strip button").all()) {
      const name = await group.innerText();
      await group.click();
      const more = ".content details:not([open]) > summary:visible";
      await openAll(page.locator(more));
      expect(await overflow(page), `${name} width`).toBe(0);
      expect(
        await smallTargets(page, MIN_STUDIO_TARGET_PX),
        `${name} targets`,
      ).toEqual([]);
      expect(await smallText(page), `${name} text`).toEqual([]);
    }
  });
}

test("shows a footer in our preview while its settings are open", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4175/");
  const preview = page.frameLocator("iframe");
  await expect(preview.locator("#profile-name")).toBeVisible();
  for (const name of ["Profile", "Footer"]) {
    await page.getByRole("button", { name, exact: true }).click();
  }
  await expect(preview.locator("footer .title")).toBeInViewport();
});

test("keeps a long button clear of a profile picture", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4175/");
  const preview = page.frameLocator("iframe");
  await expect(preview.locator("#profile-name")).toBeVisible();
  for (const name of ["Profile", "Button"]) {
    await page.getByRole("button", { name, exact: true }).click();
  }
  await page
    .locator('[data-field="action-text"]')
    .fill("Commission me ok");
  const link = preview.locator(".action a");
  await expect(link).toHaveAccessibleName(/Commission/);
  const face = await preview.locator(".face").first().boundingBox();
  const box = await link.boundingBox();
  expect(box?.x).toBeGreaterThan((face?.x ?? 0) + (face?.width ?? 0));
});

test("moves one picture per swipe without switching its shader", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("article button").first().click();
  const dialog = page.locator("dialog");
  const title = dialog.locator("h2");
  await expect(dialog.getByRole("button", { name: "Next" })).toHaveCSS(
    "opacity",
    "1",
  );
  const before = await title.textContent();
  const touch = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove", x: number) =>
    touch.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: [{ x, y: 330 }],
    });
  await send("touchStart", 220);
  for (const x of [190, 150, 110, 80]) {
    await send("touchMove", x);
  }
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(title).not.toHaveText(before ?? "");
  await expect(dialog.locator("button.picture")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await dialog.getByRole("button", { name: "Previous" }).click();
  await expect(title).toHaveText(before ?? "");
});
