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
  ).toHaveAttribute("href", "/studio/");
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
    await page.waitForTimeout(1800);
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

test("moves a flat strip by scrolling alone", async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const { clientHeight = 0 } = document.querySelector("canvas") ?? {};
    scrollTo(0, clientHeight * 2.6);
  });
  const strip = async () =>
    (await page.screenshot()).toString("base64");
  let before = "";
  await expect
    .poll(async () => {
      const last = before;
      before = await strip();
      return before === last;
    })
    .toBe(true);
  await page.mouse.move(280, 260);
  await page.mouse.down();
  await page.mouse.move(60, 260, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  expect((await strip()) === before).toBe(true);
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
  await expect.poll(() => ground(page)).not.toBe(before);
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
  await expect(page.getByRole("button")).toHaveCount(0);
});
