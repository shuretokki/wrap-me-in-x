import { expect, test } from "@playwright/test";

test("shows a way back to our top once a profile picture leaves", async ({
  page,
}) => {
  await page.goto("/");
  const back = page.getByRole("button", { name: "Back to top" });
  await expect(back).toHaveAttribute("inert");
  await page
    .getByRole("button", { name: "Open bookbinder" })
    .scrollIntoViewIfNeeded();
  await expect(back).not.toHaveAttribute("inert");
  await expect(back).toBeInViewport();
  await back.click();
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBe(0);
  await expect(back).toHaveAttribute("inert");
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
  await expect(back).toHaveAttribute("inert");
  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
  });
  await expect(back).not.toHaveAttribute("inert");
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

test("moves one name and one picture into our bar", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await expect(
    page.locator("main canvas[data-printed]").first(),
  ).toBeAttached({ timeout: 20_000 });
  const name = page.getByRole("heading", { level: 1 });
  const large = await name.boundingBox();
  await page
    .getByRole("button", { name: "Open bookbinder" })
    .scrollIntoViewIfNeeded();
  await expect(name).toBeInViewport();
  const small = await name.boundingBox();
  expect(small?.y).toBeLessThan(20);
  expect(small?.height).toBeLessThan((large?.height ?? 0) * 0.7);
  expect(small?.x).toBeGreaterThan(large?.x ?? 0);
  const face = await page.locator(".avatar").boundingBox();
  expect(face?.width).toBeLessThan(46);
  await expect(page.locator(".mini")).toHaveCSS("opacity", "1");
});

test("keeps a long name readable in a still bar", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const name = page.getByRole("heading", { level: 1 });
  await expect(page.locator(".travels")).toHaveCount(1);
  await name.evaluate((el) => {
    el.textContent = "A remarkably long name ".repeat(4);
  });
  await expect(page.locator(".travels")).toHaveCount(0);
});

test("shows a still name bar while movement is paused", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Open bookbinder" })
    .scrollIntoViewIfNeeded();
  await expect(
    page.getByRole("heading", { level: 1 }),
  ).not.toBeInViewport();
  await expect(
    page.getByRole("button", { name: "Back to top" }),
  ).toBeInViewport();
  await expect(page.locator(".still .name")).toHaveText(
    "Robin Example",
  );
});
