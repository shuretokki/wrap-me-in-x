import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const RENDER_TIMEOUT_MS = 20_000;

async function waitForRender(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForFunction(
    () => {
      const scope = document.querySelector("dialog[open]") ?? document;
      const nodes = scope.querySelectorAll("canvas");
      return Array.from(nodes).every((el) => {
        const rect = el.getBoundingClientRect();
        const shown =
          rect.width > 0 &&
          rect.height > 0 &&
          rect.right > 0 &&
          rect.bottom > 0 &&
          rect.left < innerWidth &&
          rect.top < innerHeight;
        if (!shown) {
          return true;
        }

        // ink pictures start hidden and expose data-printed after drawing.
        if (el.matches("img + canvas")) {
          return el.hasAttribute("data-printed");
        }
        // cloud and avatar canvases start transparent and draw opaque pixels.
        return (
          el.getContext("2d")?.getImageData(0, 0, 1, 1).data[3] === 255
        );
      });
    },
    undefined,
    { timeout: RENDER_TIMEOUT_MS },
  );
}

test.skip(
  process.platform !== "linux",
  "Font and canvas rendering differ across systems. Use Linux baselines from CI.",
);
test.use({ reducedMotion: "reduce" });

test.beforeEach(async ({ page }, info) => {
  test.skip(
    info.project.name === "desktop",
    "CI baselines use mobile projects.",
  );
  await page.goto("/");
});

for (const theme of ["light", "dark"] as const) {
  test.describe(theme, () => {
    test.use({ colorScheme: theme });

    test("top of page", async ({ page }) => {
      await waitForRender(page);
      await expect(page).toHaveScreenshot(`home-${theme}.png`);
    });

    test("project post", async ({ page }) => {
      const post = page.getByRole("article").filter({
        has: page.getByRole("heading", {
          name: "air-watch",
          exact: true,
        }),
      });
      await post.scrollIntoViewIfNeeded();
      await expect(post.locator("canvas[data-printed]")).toBeAttached({
        timeout: RENDER_TIMEOUT_MS,
      });
      await waitForRender(page);
      await expect(post).toHaveScreenshot(`post-${theme}.png`);
    });

    test("settings menu", async ({ page }) => {
      await page.getByRole("button", { name: "Settings" }).click();
      await expect(
        page.getByRole("button", {
          name: theme === "dark" ? "Light Mode" : "Dark Mode",
        }),
      ).toBeVisible();
      await waitForRender(page);
      await expect(page).toHaveScreenshot(`settings-${theme}.png`);
    });

    test("Media tab", async ({ page }) => {
      await page.getByRole("tab", { name: "Media" }).click();
      const media = page.getByRole("tabpanel", { name: "Media" });
      await media.scrollIntoViewIfNeeded();
      await waitForRender(page);
      await expect(page).toHaveScreenshot(`media-${theme}.png`);
    });

    test("picture viewer", async ({ page }) => {
      await page
        .getByRole("button", { name: "Open lily-pond" })
        .click();
      const view = page.getByRole("dialog", {
        name: "lily-pond",
      });
      await expect(view).toHaveCSS("opacity", "1");
      await waitForRender(page);
      await expect(page).toHaveScreenshot(`viewer-${theme}.png`);
    });
  });
}
