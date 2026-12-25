import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

async function centre(el: Locator) {
  const box = await el.boundingBox();
  expect(box).not.toBeNull();
  return {
    x: (box?.x ?? 0) + (box?.width ?? 0) / 2,
    y: (box?.y ?? 0) + (box?.height ?? 0) / 2,
  };
}

async function openThread(page: Page) {
  await page.goto("http://127.0.0.1:4175/");
  await page.getByRole("button", { name: "Work", exact: true }).click();
  const tab = page.getByRole("button", { name: "Thread", exact: true });
  if (await tab.isVisible()) {
    await tab.click();
  }
  const group = page.getByRole("region", {
    name: "Thread",
    exact: true,
  });
  await expect(group).toBeVisible();
  const start = group.getByRole("button", { name: "Start a thread" });
  if (await start.isVisible()) {
    await start.click();
  }
  return group;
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
  const mode = page.getByRole("button", {
    name: "Use as a visitor",
  });
  await mode.tap();
  await expect(heading).toHaveCount(0);
  await mode.tap();
  await more.tap();
  await preview.getByRole("link", { name: "Back" }).tap();
  await theme.tap();
  await expect(heading).toHaveCount(0);
});

test("adjusts a surviving step picture after replacing its neighbour", async ({
  page,
}) => {
  const group = await openThread(page);
  await group.getByRole("button", { name: "Add step" }).click();
  await page.getByRole("menuitem", { name: "Result" }).click();
  const pick = async (label: string, file: string) => {
    const box = group.getByRole("group", { name: label, exact: true });
    await box.locator('input[type="file"]').setInputFiles(file);
    const crop = box.getByRole("group", { name: /^Position/ });
    await expect(crop.getByTestId("cropper")).toBeVisible();
    await expect
      .poll(() =>
        crop
          .locator("img")
          .evaluate((img: HTMLImageElement) => img.naturalWidth),
      )
      .toBeGreaterThan(0);
    await box.getByRole("button", { name: "Use picture" }).click();
    await expect(crop).toBeHidden();
  };
  await pick("Add picture", "static/media/bookbinder.webp");
  await pick("Add picture", "static/media/avatar.webp");
  const first = group.getByRole("group", {
    name: "Picture 1",
    exact: true,
  });
  const prior = await first
    .locator("img")
    .evaluate((img: HTMLImageElement) => img.src);
  const src = await group
    .getByRole("group", { name: "Picture 2", exact: true })
    .locator("img")
    .evaluate((img: HTMLImageElement) => img.src);
  await pick("Picture 1", "static/media/banner.webp");
  await expect(first.locator("img")).not.toHaveAttribute("src", prior);
  await first
    .getByRole("button", { name: "Remove", exact: true })
    .click();
  await expect(first.locator("img")).toHaveAttribute("src", src);
  await first
    .getByRole("button", { name: "Adjust", exact: true })
    .click();
  const crop = first.getByRole("group", { name: /^Position/ });
  await expect
    .poll(() =>
      crop
        .locator("img")
        .evaluate(
          (img: HTMLImageElement) =>
            img.naturalWidth / img.naturalHeight,
        ),
    )
    .toBeCloseTo(1);
});

test("takes me to the step named in a draft problem", async ({
  page,
}) => {
  const group = await openThread(page);
  const add = group.getByRole("button", { name: "Add step" });
  await add.click();
  await page.getByRole("menuitem", { name: "The problem" }).click();
  await group.getByLabel("Step text").fill("First step is ready.");
  await add.click();
  await page.getByRole("menuitem", { name: "Result" }).click();
  await group
    .getByRole("list", { name: "Steps" })
    .getByRole("button", { name: "The problem", exact: true })
    .click();
  const title = group.getByLabel("Step title");
  const text = group.getByLabel("Step text");
  await expect(title).toHaveValue("The problem");

  await page
    .getByRole("button", { name: "1 to fix", exact: true })
    .click();
  const fix = page.getByRole("button", {
    name: /: Result.*Take me there$/,
  });
  await fix.click();
  await expect(fix).toBeHidden();
  await expect(add).toBeVisible();
  await expect(title).toBeVisible();
  await expect(title).toHaveValue("Result");
  await expect(text).toBeVisible();
  await expect(text).toBeFocused();
});
