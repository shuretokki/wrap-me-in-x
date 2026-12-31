import { expect, test } from "@playwright/test";
import type { Locator } from "@playwright/test";
import { openTab } from "./tabs";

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
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(back).toHaveAttribute("inert");
});

test("docks a nearby wheel gesture and lets scrolling continue", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  test.skip(
    !(await page.evaluate(
      () =>
        CSS.supports("animation-timeline: scroll()") &&
        "onscrollend" in window &&
        matchMedia("(pointer: fine)").matches,
    )),
    "Requires scroll timelines and wheel input.",
  );
  const dock = page.locator(".dock");
  const target = await dock.evaluate((el) =>
    Math.ceil(el.getBoundingClientRect().top + window.scrollY),
  );
  const position = () => page.evaluate(() => window.scrollY);
  await page.evaluate((top) => window.scrollTo(0, top), target - 55);
  await expect.poll(position).toBe(target - 55);
  await page.evaluate((top) => {
    const check = () => {
      if (window.scrollY === top) {
        document.body.dataset["docked"] = "true";
        window.removeEventListener("scrollend", check);
      }
    };
    window.addEventListener("scrollend", check);
  }, target);
  await page.mouse.move(100, 100);
  await page.mouse.wheel(0, 100);
  await expect(page.locator("body")).toHaveAttribute(
    "data-docked",
    "true",
  );

  await page.mouse.wheel(0, 70);
  await expect.poll(position).toBe(target + 70);
  await page.mouse.wheel(0, -90);
  await expect.poll(position).toBe(target - 20);
});

test("docks a nearby touch gesture", async ({ page }, info) => {
  test.skip(
    info.project.name !== "narrow-touch",
    "Requires Chromium touch emulation.",
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const target = await page
    .locator(".dock")
    .evaluate((el) =>
      Math.ceil(el.getBoundingClientRect().top + window.scrollY),
    );
  await page.evaluate((top) => window.scrollTo(0, top), target - 52);
  const touch = await page.context().newCDPSession(page);
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: 160, y: 450 }],
  });
  for (const y of [435, 420, 405, 405, 405]) {
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: 160, y }],
    });
  }
  const beforeRelease = await page.evaluate(() => window.scrollY);
  expect(beforeRelease).toBeGreaterThan(target - 48);
  expect(beforeRelease).toBeLessThan(target);
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBe(target);
});

test("keeps magnetic scrolling off with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".dock")).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveAttribute("data-motion");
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
    name: "Follow",
  });
  await page.keyboard.press("Tab");
  await follow.focus();
  await expect(follow).toBeFocused();
  const ring = () =>
    follow.locator(".face").evaluate((el) => {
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

test("ends both tabs with a way to get in touch", async ({ page }) => {
  await page.goto("/");
  const hello = page.getByRole("link", {
    name: "Say hi on example.com",
  });
  for (const name of ["Work", "Media"]) {
    await openTab(page, name);
    await hello.scrollIntoViewIfNeeded();
    await expect(hello).toBeInViewport();
  }
});

test("marks each selected tab after a visitor disables motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const projects = page.getByRole("tab", { name: "Work" });
  const media = page.getByRole("tab", { name: "Media" });
  const underlined = async () => {
    const mark = await page.locator(".indicator").evaluate((el) => {
      const { left, width } = el.getBoundingClientRect();
      return left + width / 2;
    });
    const box = await media.boundingBox();
    return mark > (box?.x ?? 0) ? "Media" : "Work";
  };
  await openTab(page, "Media");
  await expect.poll(underlined).toBe("Media");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Disable Motion" }).click();
  await page.keyboard.press("Escape");
  await projects.click();
  expect(await underlined()).toBe("Work");
  await media.click();
  expect(await underlined()).toBe("Media");
  await projects.click();
  expect(await underlined()).toBe("Work");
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

test("keeps a long name readable in a still bar", async ({ page }) => {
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

function countRolls(link: Locator) {
  return link.evaluate(
    (el) => el.querySelector(".roll > span")?.getAnimations().length,
  );
}

function holdRipples(link: Locator) {
  return link.evaluate((el) => {
    const play = Element.prototype.animate;
    Element.prototype.animate = function (frames, timing) {
      const run = play.call(this, frames, timing);
      if (
        el.contains(this) &&
        Array.isArray(frames) &&
        frames.length === 3
      ) {
        run.pause();
      }
      return run;
    };
  });
}

function readDelays(link: Locator) {
  return link.evaluate((el) =>
    Array.from(el.querySelectorAll(".roll > span")).flatMap((letter) =>
      letter
        .getAnimations()
        .map((run) => run.effect?.getTiming().delay),
    ),
  );
}

test("rolls letters again for each visit of a pointer", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await expect(page.locator(".travels")).toHaveCount(1);
  const hello = page.getByRole("link", {
    name: "Say hi on example.com",
    exact: true,
  });
  await hello.evaluate((el) => {
    const play = Element.prototype.animate;
    Element.prototype.animate = function (frames, timing) {
      if (el.contains(this) && this.matches(".roll > :first-child")) {
        el.dataset["rolls"] = `${el.dataset["rolls"] ?? ""}x`;
      }
      return play.call(this, frames, timing);
    };
  });
  await hello.dispatchEvent("pointerenter");
  await hello.dispatchEvent("pointerenter");
  await expect(hello).toHaveAttribute("data-rolls", "xx");
  await expect.poll(() => countRolls(hello)).toBe(0);
});

test("stops moving letters when a visitor disables motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await expect(page.locator(".travels")).toHaveCount(1);
  const follow = page.getByRole("link", {
    name: "Follow",
  });
  const moving = () =>
    follow.evaluate((el) => el.getAnimations({ subtree: true }).length);
  await follow.dispatchEvent("pointerenter");
  expect(await moving()).toBeGreaterThan(1);
  await page
    .locator("#profile-settings button")
    .last()
    .evaluate((el: HTMLButtonElement) => {
      el.click();
    });
  await expect(follow).not.toHaveAttribute("data-playing");
  expect(await moving()).toBe(0);
  await follow.dispatchEvent("pointerenter");
  await expect(follow).not.toHaveAttribute("data-playing");
});

const RIPPLE_DELAYS_MS = [0, 55, 110, 165, 220, 275];

test("ripples idle letters once a visitor enables motion", async ({
  page,
}) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const follow = page.getByRole("link", {
    name: "Follow",
  });
  await expect(follow).toBeInViewport();
  await holdRipples(follow);
  await page.clock.fastForward(6000);
  expect(await readDelays(follow)).toEqual([]);
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Enable Motion" }).click();
  await page.clock.fastForward(5100);
  expect(await readDelays(follow)).toEqual(RIPPLE_DELAYS_MS);
  await follow.dispatchEvent("pointerenter");
  expect(await readDelays(follow)).not.toContain(55);
});

test("ends a ripple once its button leaves our screen", async ({
  page,
}) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const follow = page.getByRole("link", {
    name: "Follow",
  });
  await expect(follow).toBeInViewport();
  await expect(page.locator(".travels")).toHaveCount(1);
  await holdRipples(follow);
  await page.clock.fastForward(5100);
  expect(await readDelays(follow)).toEqual(RIPPLE_DELAYS_MS);
  await page.evaluate(() => {
    scrollTo(0, document.body.scrollHeight);
  });
  await expect.poll(() => readDelays(follow)).toEqual([]);
});
