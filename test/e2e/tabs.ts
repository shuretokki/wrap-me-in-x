import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/**
 * Open one tab, even when this page has not started yet.
 *
 * A click before start does nothing, because tabs need a script.
 *
 * @param page - Page that shows our tabs.
 * @param name - Visible name of a tab.
 */
export async function openTab(page: Page, name: string) {
  const tab = page.getByRole("tab", { name });
  await expect(async () => {
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true", {
      timeout: 500,
    });
  }).toPass({ timeout: 10_000 });
}
