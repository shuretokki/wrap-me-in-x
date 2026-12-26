import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

async function openSettings(page: Page) {
  await page.getByRole("button", { name: "Settings" }).click();
}

test("renders an accessible timeline in date order without overflow", async ({
  page,
}) => {
  const res = await page.goto("/");
  expect(res?.ok()).toBe(true);
  const main = page.getByRole("main");
  await expect(
    main.getByRole("heading", {
      level: 1,
      name: "Robin Example",
    }),
  ).toBeVisible();
  await expect(main.getByRole("heading", { level: 2 })).toHaveText([
    "lily-pond",
    "air-watch",
    "bookbinder",
  ]);
  await expect(
    main.getByRole("link", {
      name: "Docs: lily-pond",
    }),
  ).toHaveAttribute("href", "https://example.com/robin/lily-pond/docs");
  const { violations } = await new AxeBuilder({
    page,
  }).analyze();
  expect(violations).toEqual([]);
  const delta = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(delta).toBeLessThanOrEqual(0);
});

test("aligns a post byline with its avatar and starts its title below", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  const post = page.getByRole("article", { name: "lily-pond" });
  const avatar = await post
    .locator(":scope > :is(img, canvas)")
    .boundingBox();
  const byline = await post.locator(".by").boundingBox();
  const title = await post
    .getByRole("heading", { level: 2 })
    .boundingBox();
  if (avatar === null || byline === null || title === null) {
    throw new Error("Expected a visible avatar, byline and title.");
  }
  expect(Math.abs(byline.y - avatar.y)).toBeLessThan(1);
  expect(Math.abs(title.y - byline.y - byline.height)).toBeLessThan(1);
});

test("moves tab selection and focus with arrows, Home and End", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.locator("main canvas[data-printed]").first(),
  ).toBeAttached({
    timeout: 15_000,
  });
  const projects = page.getByRole("tab", {
    name: "Work",
  });
  const media = page.getByRole("tab", { name: "Media" });
  await projects.focus();
  await page.keyboard.press("ArrowRight");
  await expect(media).toBeFocused();
  await expect(media).toHaveAttribute("aria-selected", "true");
  await expect(projects).toHaveAttribute("tabindex", "-1");
  await expect(
    page.getByRole("tabpanel", { name: "Media" }).getByRole("button"),
  ).toHaveCount(3);
  await page.keyboard.press("Home");
  await expect(projects).toBeFocused();
  await page.keyboard.press("End");
  await expect(media).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(projects).toBeFocused();
});

test("opens a picture, switches projects and returns to its thumbnail on Escape", async ({
  page,
  browserName,
}) => {
  await page.goto("/");
  await expect(
    page.locator("main canvas[data-printed]").first(),
  ).toBeAttached({
    timeout: 20_000,
  });
  const trigger = page.getByRole("button", {
    name: "Open lily-pond",
  });
  const main = page.locator("main");
  const width = await main.evaluate(
    (el) => el.getBoundingClientRect().width,
  );
  await trigger.click();
  const view = page.getByRole("dialog", {
    name: "lily-pond",
  });
  await expect(view).toBeVisible();
  await expect(
    view.getByText(
      "A quiet pond that grows one lily for every kind word.",
    ),
  ).toBeVisible();
  await expect(
    view.getByRole("link", { name: "Code" }),
  ).toHaveAttribute("href", "https://example.com/robin/lily-pond");
  const y = await page.evaluate(() => window.scrollY);
  await expect(page.locator("html")).toHaveCSS("overflow", "visible");
  await page.keyboard.press("PageDown");
  expect(
    await main.evaluate((el) => el.getBoundingClientRect().width),
  ).toBe(width);
  await view.getByRole("heading").hover();
  if (browserName === "chromium") {
    await page.mouse.wheel(0, 500);
  }
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
  expect(await page.evaluate(() => window.scrollY)).toBe(y);
  await page.keyboard.press("ArrowRight");
  await expect(view).toBeVisible();
  await page.keyboard.press("ArrowDown");
  const next = page.getByRole("dialog", {
    name: "air-watch",
  });
  await expect(next).toBeVisible();
  await next
    .getByRole("button", {
      name: "Show air-watch in full colour",
    })
    .click();
  await expect(
    next.getByRole("button", {
      name: "Show air-watch in full colour",
    }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await expect(next).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(next).toBeHidden();
  const shown = page.getByRole("button", {
    name: "Open air-watch",
  });
  await expect(shown).toBeFocused();
  await expect(shown).toBeInViewport();
  await trigger.click();
  await page.keyboard.press("Escape");
  await expect(view).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(view).toBeVisible();
});

test("prints a picture at full size and restores focus in reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const trigger = page.getByRole("button", {
    name: "Open lily-pond",
  });
  await trigger.scrollIntoViewIfNeeded();
  await expect(trigger.locator("canvas[data-printed]")).toBeAttached({
    timeout: 20_000,
  });
  await trigger.click();
  const view = page.getByRole("dialog", {
    name: "lily-pond",
  });
  await expect(view).toBeVisible();
  await expect(view.locator("canvas[data-printed]")).toBeVisible();
  await expect(view).toHaveCSS("opacity", "1");
  await page.keyboard.press("Escape");
  await expect(view).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("opens accessible settings and returns focus on Escape", async ({
  page,
}) => {
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Settings" });
  const theme = page.getByRole("button", {
    name: /^(Dark|Light) Mode$/,
  });
  const movement = page.getByRole("button", {
    name: /^(Disable|Enable) Motion$/,
  });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(theme).toBeVisible();
  await expect(movement).toBeVisible();
  // words and paper that still fade in have too little contrast.
  await expect
    .poll(() =>
      page
        .locator(".panel")
        .evaluate((el) => el.getAnimations({ subtree: true }).length),
    )
    .toBe(0);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  await theme.focus();
  await expect(theme).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(theme).toBeHidden();
  await expect(movement).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("restores a visitor's theme after reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await openSettings(page);
  const html = page.locator("html");
  const dark = page.getByRole("button", { name: "Dark Mode" });
  const light = page.getByRole("button", { name: "Light Mode" });
  await dark.click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(light).toBeVisible();
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(light).toBeHidden();
  await openSettings(page);
  await expect(light).toBeVisible();
});

test("shows the original pictures when WebGL2 is unavailable", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const proto = HTMLCanvasElement.prototype;
    const get = proto.getContext;
    Object.defineProperty(proto, "getContext", {
      value(this: HTMLCanvasElement, id: string, opts?: unknown) {
        return id === "webgl2" ? null : get.call(this, id, opts);
      },
    });
  });
  await page.goto("/");
  const imgs = page.locator("main img");
  await expect(imgs).toHaveCount(6);
  for (const img of await imgs.all()) {
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        img.evaluate((el: HTMLImageElement) => el.naturalWidth > 0),
      )
      .toBe(true);
    await expect(img).toBeVisible();
  }
  await expect(page.locator("main canvas[data-printed]")).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", {
      name: "Show banner in full colour",
    }),
  ).toBeDisabled();
});

function canvasSnapshots(page: Page) {
  return page
    .locator("canvas.background, main canvas[data-printed]")
    .evaluateAll((nodes: Array<HTMLCanvasElement>) =>
      nodes.map((el) => el.toDataURL()),
    );
}

test("honors reduced motion and follows preference changes live", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await openSettings(page);
  await expect(
    page.getByRole("button", { name: "Enable Motion" }),
  ).toBeVisible();
  await expect(
    page.locator("main canvas[data-printed]").first(),
  ).toBeAttached({
    timeout: 15_000,
  });
  const background = page.locator("canvas.background");
  if (await background.isVisible()) {
    await expect(background).toHaveAttribute("data-drawn");
  }
  await page.clock.install();
  await page.clock.runFor(100);
  const still = await canvasSnapshots(page);
  await page.clock.runFor(100);
  expect(await canvasSnapshots(page)).toEqual(still);
  await page.emulateMedia({
    reducedMotion: "no-preference",
  });
  await expect(
    page.getByRole("button", { name: "Disable Motion" }),
  ).toBeVisible();
});

test("pauses movement, persists the choice, and resumes on request", async ({
  page,
}) => {
  await page.emulateMedia({
    reducedMotion: "no-preference",
  });
  await page.goto("/");
  await openSettings(page);
  const disable = page.getByRole("button", {
    name: "Disable Motion",
  });
  const enable = page.getByRole("button", {
    name: "Enable Motion",
  });
  await disable.click();
  await expect(enable).toBeVisible();
  await page.reload();
  await expect(enable).toBeHidden();
  await openSettings(page);
  await expect(enable).toBeVisible();
  await expect(
    page.locator("main canvas[data-printed]").first(),
  ).toBeAttached({
    timeout: 15_000,
  });
  const background = page.locator("canvas.background");
  if (await background.isVisible()) {
    await expect(background).toHaveAttribute("data-drawn");
  }
  await page.clock.install();
  await page.clock.runFor(100);
  const still = await canvasSnapshots(page);
  await page.clock.runFor(100);
  expect(await canvasSnapshots(page)).toEqual(still);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await enable.click();
  await expect(disable).toBeVisible();
  await page.clock.runFor(100);
  expect(await canvasSnapshots(page)).not.toEqual(still);
  await page.reload();
  await expect(disable).toBeHidden();
  await openSettings(page);
  await expect(disable).toBeVisible();
});

test("prints a picture in one ink before it enters view", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.locator("main canvas[data-printed]").first(),
  ).toBeAttached({
    timeout: 20_000,
  });
  const print = page
    .getByRole("button", { name: "Open bookbinder" })
    .locator("canvas");
  await print.evaluate((el) => {
    const box = el.getBoundingClientRect();
    window.scrollBy(
      0,
      box.top - window.innerHeight - window.innerWidth * 0.1,
    );
  });
  await expect(print).not.toBeInViewport();
  await expect(print).toHaveAttribute("data-printed");
  const colors = await print.evaluate((el: HTMLCanvasElement) => {
    const { data } = el
      .getContext("2d")
      ?.getImageData(0, 0, el.width, el.height) ?? { data: [] };
    const found = new Set<string>();
    for (let i = 0; i < data.length; i += 4) {
      found.add([data[i], data[i + 1], data[i + 2]].join(" "));
    }
    return found.size;
  });
  expect(colors).toBe(2);
});
