import { expect, test } from "@playwright/test";
import { openWork, openWorkList, workRows } from "./studio-settings";

test("adds a project, note and comparison from one menu", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "desktop",
    "Checks fine pointer focus.",
  );
  await page.goto("http://127.0.0.1:4175/");
  const preview = page.frameLocator("iframe");
  await expect(preview.locator("#profile-name")).toBeVisible();
  const add = async (name: string) => {
    await openWorkList(page);
    await page.getByRole("button", { name: "Add post" }).click();
    await page.getByRole("menuitem", { name, exact: true }).click();
  };
  const title = page.getByRole("textbox", { name: "Title" });
  const text = page.getByRole("textbox", { name: "About it" });
  const pictures = page.getByRole("list", { name: "Pictures" });
  const compare = page.getByLabel("Before and after", { exact: true });
  const count = pictures.getByRole("listitem");

  await add("Project");
  await expect(title).toHaveValue("New post");
  await openWork(page, { section: "Media" });
  await expect(count).toHaveCount(1);
  await expect(compare).toHaveCount(0);

  await add("Before and after");
  await openWork(page, { section: "Media" });
  await expect(count).toHaveCount(2);
  await expect(compare).toBeChecked();
  await compare.uncheck();
  await expect(compare).not.toBeChecked();
  await compare.check();
  await pictures.getByRole("button", { name: "Remove Cover" }).click();
  await expect(compare).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(compare).toBeChecked();
  await openWork(page);
  await title.fill("Picture pair");
  await expect(
    preview.getByRole("slider", {
      name: "Compare before and after: Picture pair",
    }),
  ).toBeVisible();

  await add("Note");
  await expect(title).toHaveValue("");
  await expect(text).toHaveValue("");
  await expect(text).toBeFocused();
  await expect(title).toHaveAttribute("aria-invalid", "true");
  await openWork(page, { section: "Media" });
  await expect(count).toHaveCount(0);
  await openWork(page);
  const pair = preview.getByRole("article", { name: "Picture pair" });
  await expect(pair).toBeVisible();
  await text.fill("A short studio note");
  const note = preview.getByRole("article", {
    name: "A short studio note",
  });
  await expect(note).toBeVisible();
  await expect(note.getByRole("heading")).toHaveCount(0);
  await expect(page.getByRole("status").first()).toHaveText("Saved");
  await page.reload();
  await expect(note).toBeVisible();
});

test("counts one tap on a post or its bin once", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "narrow-touch",
    "Needs a touch screen.",
  );
  await page.goto("http://127.0.0.1:4175/");
  await expect(
    page.frameLocator("iframe").locator("#profile-name"),
  ).toBeVisible();
  await openWorkList(page, (el) => el.tap());
  const rows = workRows(page).locator("[data-settings-post]");
  const count = await rows.count();
  const ask = page.getByRole("dialog");

  await rows.nth(1).tap();
  const title = page.getByRole("textbox", { name: "Title" });
  await expect(title).toBeVisible();
  const name = await title.inputValue();
  const remove = page.getByRole("button", { name: "Remove post" });
  await remove.tap();
  await expect(ask).toBeVisible();
  // a second press would come at once and close it again.
  await page.waitForTimeout(400);
  await expect(ask).toBeVisible();
  await ask.getByRole("button", { name: "Keep post" }).tap();
  await expect(ask).toBeHidden();

  await remove.tap();
  await ask
    .getByRole("button", { name: "Remove post", exact: true })
    .tap();
  await expect(rows).toHaveCount(count - 1);
  await page.getByRole("button", { name: "Undo", exact: true }).tap();
  await expect(rows).toHaveCount(count);
  await rows.nth(1).tap();
  await expect(title).toHaveValue(name);
});

test("returns focus from a section to its post and list", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4175/");
  await openWorkList(page);
  const row = workRows(page).locator("[data-settings-post]").first();
  const name = (await row.getAttribute("aria-label")) ?? "";
  await expect(row).toHaveAccessibleDescription(/Project/);
  await row.click();
  const heading = page.locator("[data-settings-title]");
  await expect(heading).toHaveText(name);
  await expect(heading).toBeFocused();
  for (const label of ["Media", "Thread", "Links", "Details"]) {
    const el = page.getByRole("button", { name: label, exact: true });
    await el.click();
    await expect(heading).toHaveText(label);
    await expect(heading).toBeFocused();
    await page.getByRole("button", { name: `Back to ${name}` }).click();
    await expect(el).toBeFocused();
  }
  await page.goBack();
  await expect(row).toBeFocused();
  await page.goBack();
  await expect(
    page.getByRole("button", { name: "Work" }),
  ).toBeFocused();
});

test("keeps Close and fields inside our card with a long title", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4175/");
  await openWorkList(page);
  await workRows(page).locator("[data-settings-post]").first().click();
  const title = page.getByRole("textbox", { name: "Title" });
  await title.fill("A long title that never ends ".repeat(4));
  const card = await page
    .getByRole("complementary", { name: "Studio settings" })
    .boundingBox();
  const end = (card?.x ?? 0) + (card?.width ?? 0);
  for (const el of [
    title,
    page.getByRole("button", { name: "Close settings" }),
  ]) {
    const box = await el.boundingBox();
    expect((box?.x ?? end) + (box?.width ?? 0)).toBeLessThan(end);
  }
});
