import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

export const settingsTab = (page: Page, tabName: string) =>
  page
    .getByRole("navigation", { name: "Settings", includeHidden: true })
    .getByRole("button", {
      name: tabName,
      exact: true,
      includeHidden: true,
    });

export const sectionRows = (page: Page, tabName: string) =>
  page.getByRole("list", { name: `${tabName} sections`, exact: true });

function makeSectionOpener(press: (el: Locator) => Promise<void>) {
  return async (page: Page, tabName: string, sectionName: string) => {
    const tab = settingsTab(page, tabName);
    const rows = sectionRows(page, tabName);
    const card = page.getByRole("complementary", {
      name: "Studio settings",
    });
    if ((await tab.getAttribute("aria-pressed")) !== "true") {
      if (!(await tab.isVisible())) {
        await press(card.getByRole("button", { name: /^Back to / }));
      }
      await press(tab);
    } else if (!(await rows.isVisible())) {
      const title = card.getByRole("heading", {
        name: sectionName,
        exact: true,
      });
      if (await title.isVisible()) {
        return;
      }
      await press(
        card.getByRole("button", { name: `Back to ${tabName}` }),
      );
    }
    await press(
      rows.getByRole("button", { name: sectionName, exact: true }),
    );
  };
}

export const openSection = makeSectionOpener((el) => el.click());
export const tapSection = makeSectionOpener((el) => el.tap());

/**
 * Locate Work rows by their accessible list name.
 *
 * @param page - Studio page.
 * @returns A locator for Work's post list.
 */
export function workRows(page: Page) {
  return page.getByRole("list", { name: "Posts", exact: true });
}

const settingsCard = (page: Page) =>
  page.getByRole("complementary", { name: "Studio settings" });

type WorkTarget = {
  post?: number;
  section?: "Media" | "Thread" | "Links" | "Details";
};

/**
 * Open Work at its post list, from any settings level.
 *
 * @param page - Studio page.
 * @param press - Mouse or touch interaction.
 * @returns A promise that resolves when Add is available in Work.
 */
export async function openWorkList(
  page: Page,
  press: (el: Locator) => Promise<void> = (el) => el.click(),
) {
  const card = settingsCard(page);
  const tab = settingsTab(page, "Work");
  const add = card.getByRole("button", { name: "Add post" });
  if ((await tab.getAttribute("aria-pressed")) !== "true") {
    if (!(await tab.isVisible())) {
      await press(card.getByRole("button", { name: /^Back to / }));
    }
    await press(tab);
  } else if (!(await add.isVisible())) {
    const back = card.getByRole("button", { name: /^Back to / });
    if ((await back.getAttribute("aria-label")) !== "Back to Work") {
      await press(back);
    }
    await press(card.getByRole("button", { name: "Back to Work" }));
  }
  await expect(add).toBeVisible();
}

/**
 * Open a Work post or section.
 *
 * @param page - Studio page.
 * @param target - Optional zero-based post position and section name.
 * @param press - Mouse or touch interaction.
 * @returns A promise that resolves when requested settings appear.
 */
export async function openWork(
  page: Page,
  target: WorkTarget = {},
  press: (el: Locator) => Promise<void> = (el) => el.click(),
) {
  const { post, section } = target;
  const card = settingsCard(page);
  const rows = sectionRows(page, "Work");
  const back = card.getByRole("button", { name: /^Back to / });
  const tab = settingsTab(page, "Work");
  if (
    post !== undefined ||
    (await tab.getAttribute("aria-pressed")) !== "true" ||
    (await workRows(page).isVisible())
  ) {
    await openWorkList(page, press);
    const posts = workRows(page).locator("[data-settings-post]");
    await press(posts.nth(post ?? 0));
  } else if (!(await rows.isVisible())) {
    await press(back);
  }
  await expect(rows).toBeVisible();
  if (section !== undefined) {
    await press(
      rows.getByRole("button", { name: section, exact: true }),
    );
    await expect(
      card.getByRole("heading", { name: section, exact: true }),
    ).toBeVisible();
  }
}

/**
 * Allow animated controls to settle before reporting undersized targets.
 *
 * @param measure - Collect labels for controls below the minimum size.
 * @param message - Identify the group of controls in a failure.
 */
export async function expectTargetSizes(
  measure: () => Promise<Array<string | null>>,
  message: string,
) {
  await expect.poll(measure, { message }).toEqual([]);
}
