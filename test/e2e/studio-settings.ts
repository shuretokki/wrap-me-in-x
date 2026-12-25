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
