import { expect, test } from "@playwright/test";

test("shows a way back to our top once a profile picture leaves", async ({
  page,
}) => {
  await page.goto("/");
  const back = page.getByRole("button", { name: "Back to top" });
  await expect(page.locator("main [inert]")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Open bookbinder" })
    .scrollIntoViewIfNeeded();
  await expect(page.locator("main [inert]")).toHaveCount(0);
  await expect(back).toBeInViewport();
  await back.click();
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBe(0);
  await expect(page.locator("main [inert]")).toHaveCount(1);
});

test("shows a way back after a jump past a tall banner", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 120 });
  await page.goto("/");
  const back = page.getByRole("button", { name: "Back to top" });
  await expect(
    page.locator("main canvas[data-printed]").first(),
  ).toBeAttached({ timeout: 20_000 });
  await expect(page.locator("main [inert]")).toHaveCount(1);
  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
  });
  await expect(page.locator("main [inert]")).toHaveCount(0);
  await expect(back).toBeInViewport();
});

test("draws a stepped focus ring on notched controls", async ({
  page,
}) => {
  await page.goto("/");
  const follow = page.getByRole("link", {
    name: "Follow on GitHub",
  });
  await page.keyboard.press("Tab");
  await follow.focus();
  await expect(follow).toBeFocused();
  const ring = () =>
    follow.evaluate((el) => {
      const css = getComputedStyle(el, "::after");
      return { clipPath: css.clipPath, content: css.content };
    });
  const { clipPath, content } = await ring();
  expect(content).toBe('""');
  expect(clipPath).toContain("evenodd");
  await page.emulateMedia({ forcedColors: "active" });
  expect((await ring()).content).toBe("none");
  await expect(follow).toHaveCSS("outline-style", "solid");
  await expect(follow).toHaveCSS("outline-width", "3px");
});

test("ends both tabs with a way to get in touch", async ({
  page,
}) => {
  await page.goto("/");
  const hello = page.getByRole("link", {
    name: "Say hi on GitHub",
  });
  for (const name of ["Projects", "Media"]) {
    await page.getByRole("tab", { name }).click();
    await hello.scrollIntoViewIfNeeded();
    await expect(hello).toBeInViewport();
  }
});

test("marks each selected tab after a visitor disables motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const projects = page.getByRole("tab", { name: "Projects" });
  const media = page.getByRole("tab", { name: "Media" });
  const underlined = async () => {
    const mark = await page
      .locator(".indicator")
      .evaluate((el) => {
        const { left, width } = el.getBoundingClientRect();
        return left + width / 2;
      });
    const box = await media.boundingBox();
    return mark > (box?.x ?? 0) ? "Media" : "Projects";
  };
  await media.click();
  await expect.poll(underlined).toBe("Media");
  await page.getByRole("button", { name: "Settings" }).click();
  await page
    .getByRole("button", { name: "Disable Motion" })
    .click();
  await page.keyboard.press("Escape");
  await projects.click();
  expect(await underlined()).toBe("Projects");
  await media.click();
  expect(await underlined()).toBe("Media");
  await projects.click();
  expect(await underlined()).toBe("Projects");
});
