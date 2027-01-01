import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const HOME = "http://127.0.0.1:4176";

async function open(page: Page) {
  await page.goto(HOME);
  await expect(page.locator("h1.drawn")).toBeAttached();
}

const ground = (page: Page) =>
  page.evaluate(() =>
    document.documentElement.style.getPropertyValue("--color-ground"),
  );

for (const path of ["/", "/404"]) {
  test(`is accessible and fits at ${path}`, async ({ page }) => {
    const errors: Array<string> = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
    });
    await page.goto(HOME + path);
    await expect(page.locator("h1")).toBeAttached();
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(violations.map(({ id }) => id)).toEqual([]);
    const { wide, view } = await page.evaluate(() => ({
      wide: document.documentElement.scrollWidth,
      view: document.documentElement.clientWidth,
    }));
    expect(wide).toBeLessThanOrEqual(view);
    expect(errors).toEqual([]);
  });
}

test("follows a device between light and dark", async ({ page }) => {
  const problems = async () => {
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2aa"])
      .analyze();
    return violations.map(({ id }) => id);
  };
  // brightest channel of a small patch of drawn ground, 0 to 255.
  const corner = async () => {
    const clip = { x: 1, y: 100, width: 24, height: 24 };
    const shot = await page.screenshot({ clip });
    return page.evaluate(
      async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const draw = document.createElement("canvas").getContext("2d");
        draw?.drawImage(img, 0, 0);
        const { data = [] } = draw?.getImageData(0, 0, 24, 24) ?? {};
        return Math.max(
          ...Array.from(data).filter((_, i) => i % 4 < 3),
        );
      },
      `data:image/png;base64,${shot.toString("base64")}`,
    );
  };
  await page.emulateMedia({
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  await open(page);
  const text = page.locator(".foot > p").first();
  await expect(text).toHaveCSS("color", "rgb(23, 24, 31)");
  await expect.poll(corner).toBeGreaterThan(200);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(text).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect.poll(corner).toBeLessThan(100);
  expect(await problems()).toEqual([]);
  const theme = page.getByRole("button", { name: "Dark mode" });
  await expect(theme).toHaveAttribute("aria-pressed", "true");
  await theme.press("Enter");
  await expect(text).toHaveCSS("color", "rgb(23, 24, 31)");
  await expect.poll(corner).toBeGreaterThan(200);
  await page.reload();
  await expect(page.locator("h1.drawn")).toBeAttached();
  await expect(theme).toHaveAttribute("aria-pressed", "false");
  await expect(text).toHaveCSS("color", "rgb(23, 24, 31)");
  await expect.poll(corner).toBeGreaterThan(200);
  await theme.click();
  await expect(theme).toHaveAttribute("aria-pressed", "true");
  await expect.poll(corner).toBeLessThan(100);
});

test("keeps its bar dark on a bright missing page", async ({
  page,
}) => {
  await page.goto(`${HOME}/404`);
  const mark = page.locator("header > a").first();
  const start = page.locator("header > a").last();
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(mark).toHaveCSS("color", "rgb(23, 24, 31)");
    await expect(start).toHaveCSS("color", "rgb(255, 255, 255)");
    const main = page.locator("main");
    await expect(main).toHaveCSS("background-color", "rgb(0, 0, 0)");
  }
});

test("shows one headline after another while scrolling", async ({
  page,
}) => {
  await open(page);
  const shown = page.locator(".steps .on");
  await expect(shown).toHaveCount(0);
  const texts = ["One page.", "Your work", "Change it"];
  for (const [i, text] of texts.entries()) {
    await page.evaluate((y) => {
      const { clientHeight = 0 } =
        document.querySelector("canvas") ?? {};
      scrollTo(0, clientHeight * y);
    }, 1.6 + i);
    await expect(shown).toHaveCount(1);
    await expect(shown).toContainText(text);
  }
  await page.evaluate(() =>
    scrollTo(0, document.documentElement.scrollHeight),
  );
  await expect(shown).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Make your page" }).last(),
  ).toHaveAttribute("href", "/studio");
  await expect(
    page.getByRole("link", { name: "Make your page" }).last(),
  ).toBeInViewport({ ratio: 1 });
});

test("rests at one stop after each swipe", async ({ page }, info) => {
  test.skip(
    info.project.name !== "narrow-touch",
    "Only Chromium can fake a finger.",
  );
  await open(page);
  const touch = await page.context().newCDPSession(page);
  const { width, height } = page.viewportSize() ?? {
    width: 0,
    height: 0,
  };
  async function swipe(way: number) {
    const x = width / 2;
    const steps = Array.from({ length: 9 }, (_, i) => i / 10);
    for (const [i, part] of steps.entries()) {
      const y = height * (way > 0 ? 0.9 - part : 0.1 + part);
      await touch.send("Input.dispatchTouchEvent", {
        type: i === 0 ? "touchStart" : "touchMove",
        touchPoints: [{ x, y }],
      });
      await page.waitForTimeout(8);
    }
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  }
  const screens = () =>
    page.evaluate(() => {
      const { clientHeight = 1 } =
        document.querySelector("canvas") ?? {};
      return Math.round((scrollY / clientHeight) * 100) / 100;
    });
  for (const stop of [1.3, 2.3, 3.3, 4.7, 5.2]) {
    await swipe(1);
    await expect.poll(screens).toBe(stop);
  }
  for (const stop of [4.7, 3.3, 2.3, 1.3, 0]) {
    await swipe(-1);
    await expect.poll(screens).toBe(stop);
  }
  // browsers must not pass such a stop, even after a hard swipe.
  const passes = await page
    .locator(".stops i")
    .evaluateAll((els) =>
      els.map((el) => getComputedStyle(el).scrollSnapStop),
    );
  expect(passes).toEqual(passes.map(() => "always"));
});

test("turns with a keyboard and stops on request", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Stop turning" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "Keep turning" }),
  ).toBeFocused();
  const front = page.getByText(/^Page of /);
  const names = new Set([await front.textContent()]);
  await page.getByRole("button", { name: "Next page" }).focus();
  const seen = new Set<string>();
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Enter");
    await expect
      .poll(
        async () => {
          const name = await front.textContent();
          return name !== null && !names.has(name);
        },
        { timeout: 15_000 },
      )
      .toBe(true);
    seen.add(await ground(page));
    names.add(await front.textContent());
  }
  expect(seen.size).toBe(3);
  expect(names.size).toBe(4);
  await page.waitForTimeout(2500);
  const before = await ground(page);
  await page.waitForTimeout(1000);
  expect(await ground(page)).toBe(before);
});

const watchFrames = `
  window.lastFrame = 0;
  const ask = window.requestAnimationFrame;
  window.requestAnimationFrame = (run) => {
    window.lastFrame = performance.now();
    return ask.call(window, run);
  };
`;

test("moves a flat strip by scrolling alone", async ({ page }) => {
  await page.addInitScript({ content: watchFrames });
  await open(page);
  await page.evaluate(() => {
    const { clientHeight = 0 } = document.querySelector("canvas") ?? {};
    scrollTo(0, clientHeight * 2.6);
  });
  // our scene asks for no more frames once it rests.
  const rest = () =>
    expect
      .poll(
        () => page.evaluate("performance.now() - window.lastFrame"),
        { timeout: 15_000 },
      )
      .toBeGreaterThan(500);
  await rest();
  const { width = 0, height = 0 } = page.viewportSize() ?? {};
  // edges of our top bar shift by a shade between two pictures.
  const clip = { x: 0, y: height / 2, width, height: height / 2 };
  const before = await page.screenshot({ clip });
  await page.mouse.move(280, 260);
  await page.mouse.down();
  await page.mouse.move(60, 260, { steps: 6 });
  await page.mouse.up();
  await rest();
  expect((await page.screenshot({ clip })).equals(before)).toBe(true);
});

test("starts still for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await expect(
    page.getByRole("button", { name: "Keep turning" }),
  ).toBeVisible();
  const before = await ground(page);
  await page.waitForTimeout(1000);
  expect(await ground(page)).toBe(before);
  await page.getByRole("button", { name: "Keep turning" }).click();
  await expect
    .poll(() => ground(page), { timeout: 30_000 })
    .not.toBe(before);
});

test("never waits for a picture that is missing", async ({ page }) => {
  await page.route("**/enzo.*.webp", (route) => route.abort());
  await page.goto(HOME);
  await expect(
    page.getByRole("img", { name: /^Portfolio of / }),
  ).toHaveCount(8);
  await expect(page.locator("h1")).toBeVisible();
});

test("shows plain pictures without WebGL2", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto(HOME);
  await expect(
    page.getByRole("img", { name: /^Portfolio of / }),
  ).toHaveCount(8);
  await expect(page.locator("h1")).toBeVisible();
  const theme = page.getByRole("button");
  await expect(theme).toHaveCount(1);
  await expect(theme).toHaveAccessibleName("Dark mode");
  await theme.click();
  await expect(theme).toHaveAttribute("aria-pressed", "true");
});

test("aligns our closing section before snapping to our footer", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(HOME);
  const closing = page.locator(".closing");
  const footer = page.getByRole("contentinfo");
  for (const section of [closing, footer]) {
    const offset = await section.evaluate((el) => {
      const end = el.getBoundingClientRect().bottom;
      window.scrollTo(0, window.scrollY + end - window.innerHeight - 8);
      return window.innerHeight;
    });
    await expect
      .poll(() =>
        section.evaluate((el) =>
          Math.round(el.getBoundingClientRect().bottom),
        ),
      )
      .toBe(offset);
  }
});

test("uses our active landing theme in our footer", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page);
  const footer = page.getByRole("contentinfo");
  const theme = page.getByRole("button", { name: "Dark mode" });
  await expect(footer).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  await theme.press("Enter");
  await expect(footer).toHaveCSS("background-color", "rgb(0, 0, 0)");
  await expect(footer).toHaveCSS("color", "rgb(255, 255, 255)");
  await theme.press("Enter");
  await expect(footer).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
});

test("links to privacy, source and the top from its footer", async ({
  browserName,
  page,
}) => {
  await page.goto(HOME);
  const footer = page.getByRole("contentinfo");
  const height = await footer.evaluate(
    (el) => el.getBoundingClientRect().height / window.innerHeight,
  );
  expect(height).toBeCloseTo(0.5);
  await expect(footer).toHaveCSS("scroll-snap-align", "end");
  const privacy = footer.getByRole("link", { name: "Privacy" });
  const source = footer.getByRole("link", { name: "Source" });
  const top = footer.getByRole("link", { name: "Back to top" });
  await expect(privacy).toHaveAttribute("href", "/privacy");
  await expect(source).toHaveAttribute(
    "href",
    "https://github.com/shuretokki/wrap-me-in-x",
  );
  await expect(footer.getByRole("link")).toHaveCount(3);
  await expect(
    footer.getByRole("img", { name: "Wrap me in X" }),
  ).toBeVisible();
  await privacy.focus();
  await expect(privacy).toBeFocused();
  for (const link of [source, top]) {
    if (browserName === "webkit") {
      await link.focus();
    } else {
      await page.keyboard.press("Tab");
    }
    await expect(link).toBeFocused();
  }
  await expect(top).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`${HOME}/#top`);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});
