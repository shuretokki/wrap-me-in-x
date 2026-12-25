import { expect, test } from "@playwright/test";
import type { Locator } from "@playwright/test";

async function centre(el: Locator) {
  const box = await el.boundingBox();
  expect(box).not.toBeNull();
  return {
    x: (box?.x ?? 0) + (box?.width ?? 0) / 2,
    y: (box?.y ?? 0) + (box?.height ?? 0) / 2,
  };
}

test("adds, moves and removes steps with touch", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "narrow-touch", "Uses touch events.");
  await page.goto("http://127.0.0.1:4175/");
  await page.getByRole("button", { name: "Work", exact: true }).tap();
  await page.getByRole("button", { name: "Thread", exact: true }).tap();
  const group = page.getByRole("region", { name: "Thread" });
  const add = group.getByRole("button", { name: "Add step" });
  for (const label of ["The problem", "Result"]) {
    await add.tap();
    await page.getByRole("menuitem", { name: label }).tap();
    await group.getByLabel("Step text").fill(`Notes for ${label}`);
  }
  const preview = page.frameLocator("iframe");
  await expect(preview.getByText("Notes for Result")).toBeAttached();
  const steps = group
    .getByRole("list", { name: "Steps" })
    .locator("li");
  await steps.first().scrollIntoViewIfNeeded();
  const from = await centre(steps.first());
  const to = await centre(steps.last());
  const touch = await page.context().newCDPSession(page);
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [from],
  });
  await page.waitForTimeout(400);
  for (const share of [0.3, 0.6, 1, 1.1]) {
    const x = from.x + (to.x - from.x) * share;
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: from.y }],
    });
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(400);
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(steps.first()).toHaveAttribute("aria-label", "Result");
  await group.getByRole("button", { name: "Remove Result" }).tap();
  await expect(steps).toHaveCount(1);
  await expect(preview.getByText("Notes for Result")).toHaveCount(0);
  await page.getByRole("button", { name: "Text", exact: true }).tap();
  const more = preview.getByRole("link", { name: "Show 1 more" });
  await expect(more).toHaveCount(0);
  await preview.getByText("Notes for The problem").tap();
  await expect(
    page.getByRole("region", { name: "Text" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Thread", exact: true }).tap();
  await add.tap();
  await page.getByRole("menuitem", { name: "Result" }).tap();
  await group.getByLabel("Step text").fill("A new result");
  await page.getByRole("button", { name: "Text", exact: true }).tap();
  await expect(more).toBeAttached();
  const theme = page.getByRole("button", { name: "Dark theme" });
  const heading = preview.getByRole("heading", {
    name: "Post",
    exact: true,
  });
  await page.getByRole("button", { name: "Use as a visitor" }).tap();
  await more.tap();
  await expect(heading).toBeVisible();
  await theme.tap();
  await expect(preview.locator("html")).toHaveAttribute(
    "data-theme",
    /dark|light/,
  );
  await expect(heading).toBeVisible();
  await preview.getByRole("link", { name: "Back" }).tap();
  await theme.tap();
  await expect(heading).toHaveCount(0);
});
