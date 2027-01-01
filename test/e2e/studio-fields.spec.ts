import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openSection, openWork, openWorkList } from "./studio-settings";

test.beforeEach(async ({ page }, info) => {
  test.skip(
    info.project.name !== "desktop",
    "Uses a wide viewport and fine-pointer focus.",
  );
  await page.goto("http://127.0.0.1:4175/");
  await expect(preview(page).locator("#profile-name")).toBeVisible();
});

const preview = (page: Page) => page.frameLocator("iframe");
const open = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).first().click();
const group = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });

test("hides and restores a post from Work", async ({ page }) => {
  await openWorkList(page);
  const row = page.locator("[data-settings-post]").first();
  const id = await row.getAttribute("data-settings-post");
  if (id === null) {
    throw new Error("Missing post ID");
  }
  const post = preview(page).locator(`[data-work-id="${id}"]`).first();
  await expect(post).toBeVisible();
  await row.click();
  const show = page.getByLabel("Show on page", { exact: true });
  await show.uncheck();
  await expect(post).toHaveCount(0);
  await openWorkList(page);
  await expect(row).toHaveAccessibleDescription(/Hidden/);
  await row.click();
  await show.check();
  await expect(post).toBeVisible();
});

test("allows four pins and opens a slot when one is removed", async ({
  page,
}) => {
  await openWork(page);
  const pin = page.getByLabel("Pin to top");
  const pick = (post: number) => openWork(page, { post });
  await pin.check();
  for (const i of [1, 2]) {
    await pick(i);
    await pin.check();
  }
  const add = async () => {
    await openWorkList(page);
    await open(page, "Add post");
    await page.getByRole("menuitem", { name: "Project" }).click();
  };
  await add();
  await pin.check();
  await add();
  await expect(pin).toBeDisabled();
  await expect(pin).toHaveAccessibleDescription(
    "Four posts are pinned already.",
  );
  await pick(1);
  await pin.uncheck();
  await pick(0);
  await expect(pin).toBeEnabled();
});

test("picks a colour by typing or with arrow keys", async ({
  page,
}) => {
  await openSection(page, "Look", "Colours");
  const box = group(page, "Colours");
  await box.getByText("Custom colours").click();
  await box.locator("summary", { hasText: "Accent" }).first().click();
  await box.getByLabel("hex").fill("#7a1f1f");
  const link = preview(page).locator(".facts a").first();
  await expect(link).toHaveCSS("color", "rgb(122, 31, 31)");
  await box.getByRole("slider").last().press("ArrowRight");
  await expect(link).not.toHaveCSS("color", "rgb(122, 31, 31)");
});

test("closes a colour picker from outside or with Escape", async ({
  page,
}) => {
  await openSection(page, "Look", "Colours");
  const box = group(page, "Colours");
  await box.getByText("Custom colours").click();
  const row = box.locator("summary", { hasText: "Accent" }).first();
  const picker = box.getByLabel("color picker").first();
  // Escape can come before a browser reports that a press opened it.
  await row.evaluate(async (el) => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    el.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    await new Promise((done) => {
      setTimeout(done, 100);
    });
  });
  await expect(picker).toHaveCount(0);
  await row.click();
  await expect(picker).toBeVisible();
  await page
    .getByRole("heading", { name: "Colours", exact: true })
    .click();
  await expect(picker).toHaveCount(0);
  await row.click();
  await page.keyboard.press("Escape");
  await expect(picker).toHaveCount(0);
  await expect(row).toBeFocused();
});

test("lists links below a bio by their site", async ({ page }) => {
  await openSection(page, "Profile", "Links and button");
  await group(page, "Links and button")
    .getByRole("button", { name: "Add link" })
    .click();
  const address = page.locator('[data-field="social-1"]');
  await address.fill("instagram.com/robin");
  await address.blur();
  await expect(
    preview(page).locator(".site").getByRole("link", {
      name: "Instagram",
    }),
  ).toHaveAttribute("href", "https://instagram.com/robin");
});

test("shows a configured privacy link in visitor Settings", async ({
  page,
}) => {
  const url = "https://example.com/privacy";
  await openSection(page, "Profile", "Links and button");
  await page.locator('[data-field="social-0"]').fill(url);
  await page.locator('[data-field="social-label-0"]').fill("Privacy");
  const frame = preview(page);
  await expect(frame.locator("#profile-settings a")).toHaveAttribute(
    "href",
    url,
  );
  await expect(frame.locator(`a[href="${url}"]`)).toHaveCount(1);
  await open(page, "Use as a visitor");
  await frame.getByRole("button", { name: "Settings" }).click();
  await expect(
    frame.getByRole("link", { name: "Privacy" }),
  ).toBeVisible();
});

test("survives a link that is only half typed", async ({ page }) => {
  await openSection(page, "Profile", "Links and button");
  await page.locator('[data-field="social-0"]').fill("https://");
  await expect(page.getByText("1 to fix")).toBeVisible();
  await page
    .locator('[data-field="social-0"]')
    .fill("https://x.com/robin");
  await expect(page.getByText("Say hi on X")).toBeVisible();
});

test("shows a page without any link or button to one", async ({
  page,
}) => {
  await expect(preview(page).locator(".site")).toHaveCount(1);
  await preview(page).locator(".site a").click();
  await expect(page.locator('[data-field="social-0"]')).toBeFocused();
  await page.getByRole("button", { name: "Remove link 1" }).click();
  await expect(preview(page).locator(".site")).toHaveCount(0);
  await expect(preview(page).locator(".action a")).toHaveCount(0);
  await expect(preview(page).locator("footer .key")).toHaveCount(0);
  await expect(page.getByText("to fix")).toHaveCount(0);
});

test("adds several contacts from one menu", async ({ page }) => {
  await openSection(page, "Profile", "Links and button");
  const box = page.getByRole("group", { name: "Contact" });
  const field = (i: number) =>
    page.locator(`[data-field="contact-${i}"]`);
  const add = async (name: string) => {
    await box.getByRole("button", { name: "Add contact" }).click();
    await page.getByRole("menuitem", { name }).click();
  };
  const buttons = preview(page).locator("footer .key");
  await add("WhatsApp");
  const code = box.getByRole("combobox", { name: "Code" });
  await code.click();
  await code.fill("indo");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(code).toHaveValue("+62");
  await field(0).fill("0812 3456 7890");
  await expect(field(0)).toHaveValue(/^812/);
  await expect(buttons.first()).toHaveAttribute(
    "href",
    "https://wa.me/6281234567890",
  );
  await field(0).fill("+44 20 7946 0958");
  await expect(code).toHaveValue("+44");
  await add("Link");
  await field(1).fill("https://cal.com/robin");
  await expect(field(1)).toHaveValue("cal.com/robin");
  await add("Email");
  await field(2).fill("6robin@example.com");
  await expect(field(2)).toHaveAttribute("type", "email");
  await expect(buttons).toHaveCount(3);
  await box.getByRole("button", { name: "Remove contact 1" }).click();
  await expect(buttons).toHaveCount(2);
  await open(page, "Undo");
  await expect(code).toHaveValue("+44");
});

test("writes a place from a city and a country, or hides it", async ({
  page,
}) => {
  await openSection(page, "Profile", "Facts");
  const box = page.getByRole("group", { name: "Location" });
  const place = preview(page).locator(".place");
  await box.getByLabel("City").fill("Surabaya");
  const country = box.getByRole("combobox", { name: "Country" });
  await country.click();
  await country.fill("cote");
  await expect(page.getByRole("option")).toHaveText(["Côte d’Ivoire"]);
  await country.fill("in");
  const best = page.getByRole("option").first();
  await expect(best).toHaveText("India");
  await expect(best).toHaveAttribute("data-highlighted", "");
  await country.fill("indonesia");
  await page.getByRole("option", { name: "Indonesia" }).click();
  await expect(place).toHaveText("Surabaya, Indonesia");
  await box.getByLabel("City").fill("");
  await country.click();
  await page.getByRole("option", { name: "No country" }).click();
  await expect(place).toHaveCount(0);
  await box.getByRole("button", { name: /^Use / }).click();
  await expect(place).toBeVisible();
  await page.locator('[data-field="since"]').fill("");
  await expect(preview(page).locator(".since")).toHaveCount(0);
});

test("leads from a list of problems to each field", async ({
  page,
}) => {
  await openSection(page, "Profile", "Name and bio");
  await page.locator('[data-field="bio"]').fill("");
  await openSection(page, "Look", "Colours");
  const colours = group(page, "Colours");
  await colours.getByText("Custom colours").click();
  await colours.locator("summary", { hasText: "Text" }).first().click();
  await colours.getByLabel("hex").fill("#f2f2f2");
  await colours.getByText("Custom colours").click();
  await page.getByRole("button", { name: /^2 to fix/ }).click();
  await page.getByRole("button", { name: /^Bio/ }).click();
  const bio = page.locator('[data-field="bio"]');
  await expect(bio).toBeFocused();
  await bio.fill("Paints boats.");
  await page.getByRole("button", { name: /^1 to fix/ }).click();
  await page.getByRole("button", { name: /^Light page: text/ }).click();
  await expect(
    page.locator('[data-field="light-text"]'),
  ).toBeInViewport();
  await expect(colours.getByText(/Pick a darker one/)).toBeVisible();
});

test("opens a menu and picks from it with keys alone", async ({
  page,
}) => {
  await openSection(page, "Profile", "Links and button");
  await page.getByRole("button", { name: "Add contact" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("l");
  await expect(
    page.getByRole("menuitem", { name: "Link" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-field="contact-0"]')).toBeFocused();
});

test("picks a year, a month or a day, or no date", async ({ page }) => {
  await openWorkList(page);
  await open(page, "Add post");
  await page.getByRole("menuitem", { name: "Project" }).click();
  const post = preview(page).locator("article").first();
  await expect(post.locator("time")).toHaveCount(0);
  const field = page.locator('[data-field="date"]');
  await expect(field).toHaveText("Add a date");
  await field.click();
  const card = page.getByRole("group", { name: "Date: When" });
  await card.getByLabel("Year", { exact: true }).fill("2024");
  await page.keyboard.press("Tab");
  await expect(post.locator("time")).toHaveText("· 2024");
  await card.getByText("Mar", { exact: true }).click();
  await expect(post.locator("time")).toHaveText("· Mar 2024");
  await card.getByText("31", { exact: true }).click();
  await expect(post.locator("time")).toHaveText("· Mar 31, 2024");
  await card.getByText("Feb", { exact: true }).click();
  await expect(post.locator("time")).toHaveText("· Feb 29, 2024");
  await card.getByText("Whole year").click();
  await expect(field).toHaveText("2024");
  await card.getByRole("button", { name: "Remove date" }).click();
  await expect(field).toHaveText("Add a date");
  await expect(field).toBeFocused();
  await expect(card).toBeHidden();
  await expect(post.locator("time")).toHaveCount(0);
});

test("limits a bio while somebody types", async ({ page }) => {
  await openSection(page, "Profile", "Name and bio");
  const bio = page.locator('[data-field="bio"]');
  await bio.fill("");
  await bio.pressSequentially("a".repeat(170), { delay: 0 });
  await expect(bio).toHaveValue("a".repeat(160));
  await expect(page.getByText("160 / 160")).toBeVisible();
});

test("lists roles with their years, and offers a CV", async ({
  page,
}) => {
  const roles = preview(page).locator(".experience li");
  await expect(roles).toHaveCount(0);
  await openSection(page, "Profile", "Experience");
  const box = group(page, "Experience");
  for (const role of ["Intern", "Painter", "Lead", "Founder"]) {
    await box.getByRole("button", { name: "Add role" }).click();
    await page.locator('[data-field="role-0"]').fill(role);
  }
  await expect(roles).toHaveCount(3);
  await expect(roles.first()).toHaveText("Founder");
  await page.locator('[data-field="role-from-0"]').click();
  const card = page.getByRole("group", { name: "Date: From" }).first();
  await card.getByLabel("Year", { exact: true }).fill("2021");
  await page.keyboard.press("Tab");
  await expect(roles.first()).toContainText("2021 – now");
  const from = page.locator('[data-field="role-from-0"]');
  const { height } = (await from.boundingBox()) ?? { height: 0 };
  await card.getByText("Sep", { exact: true }).click();
  await card.getByText("28", { exact: true }).click();
  await expect(card.getByRole("status")).toHaveText("Sep 28, 2021");
  await card.getByRole("button", { name: "Done" }).click();
  await expect(card).toBeHidden();
  await expect(from).toHaveText("Sep 28, 2021");
  expect((await from.boundingBox())?.height).toBe(height);
  await page.keyboard.press("Escape");
  await preview(page)
    .getByRole("button", { name: "Show all 4" })
    .click();
  await openSection(page, "Profile", "Facts");
  await page.locator('input[accept="application/pdf"]').setInputFiles({
    name: "cv.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4"),
  });
  const cv = preview(page).getByRole("link", { name: "CV" });
  await expect(cv).toHaveAttribute("href", /^data:application\/pdf/);
  await expect(cv).toHaveAttribute("download", /CV\.pdf$/);
  const editor = page.getByRole("group", { name: "CV", exact: true });
  const label = await editor
    .getByRole("heading", { name: "CV" })
    .boundingBox();
  const ready = editor.getByText("Your PDF is ready.");
  await expect(ready).toBeVisible();
  const file = await ready.boundingBox();
  const bin = await editor
    .getByRole("button", { name: "Remove CV" })
    .boundingBox();
  if (label === null || file === null || bin === null) {
    throw new Error("Expected a visible CV label, file and bin.");
  }
  expect(file.y - label.y - label.height).toBeLessThan(12);
  const dy = file.y + file.height / 2 - bin.y - bin.height / 2;
  expect(Math.abs(dy)).toBeLessThan(1);
  await expect(page.getByText(/to fix/)).toHaveCount(0);
});
