import { expect, test } from "@playwright/test";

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
  await page.getByRole("button", { name: "Work", exact: true }).click();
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
  await expect(count).toHaveCount(0);
  await expect(title).toHaveAttribute("aria-invalid", "true");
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
