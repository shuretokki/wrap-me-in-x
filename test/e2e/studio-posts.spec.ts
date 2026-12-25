import { expect, test } from "@playwright/test";
import { openSection, tapSection } from "./studio-settings";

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
  await openSection(page, "Work", "Text");
  const add = async (name: string) => {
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
  await openSection(page, "Work", "Pictures");
  await expect(count).toHaveCount(1);
  await expect(compare).toHaveCount(0);

  await add("Before and after");
  await expect(count).toHaveCount(2);
  await expect(compare).toBeChecked();
  await compare.uncheck();
  await expect(compare).not.toBeChecked();
  await compare.check();
  await pictures.getByRole("button", { name: "Remove Cover" }).click();
  await expect(compare).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(compare).toBeChecked();
  await openSection(page, "Work", "Text");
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
  await openSection(page, "Work", "Pictures");
  await expect(count).toHaveCount(0);
  await openSection(page, "Work", "Text");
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
  await tapSection(page, "Work", "Text");
  const posts = page.getByRole("list", { name: "Posts" });
  const items = posts.getByRole("listitem");
  const count = await items.count();
  const ask = page.getByRole("dialog");

  await posts.getByTitle("Remove").tap();
  await expect(ask).toBeVisible();
  // a second press would come at once and close it again.
  await page.waitForTimeout(400);
  await expect(ask).toBeVisible();
  await ask.getByRole("button", { name: "Keep" }).tap();
  await expect(ask).toBeHidden();

  // a bin appears in this corner once its post is chosen.
  const chip = items.nth(1).getByRole("button").first();
  const { width } = (await chip.boundingBox()) ?? { width: 0 };
  await chip.tap({ position: { x: width - 12, y: 12 } });
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(400);
  await expect(ask).toBeHidden();
  await expect(items).toHaveCount(count);
});
