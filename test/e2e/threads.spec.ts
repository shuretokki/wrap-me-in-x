import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import {
  build,
  directory,
  prepareContent,
  withPreview,
} from "./content-fixture.ts";
import {
  draft,
  join,
  PAGES,
  publish,
  save,
  unique,
} from "./service.ts";

const title = "Folding a map";
const text = "Fold each edge towards its centre.";

const spareWidth = () =>
  innerWidth - document.documentElement.scrollWidth;
const lineStart = (el: Element) =>
  Number.parseFloat(getComputedStyle(el, "::after").left);

test.describe("Folder site", () => {
  prepareContent();

  test("follows a prerendered thread without scripts", async ({
    browser,
  }) => {
    const pic = {
      src: "/media/avatar.webp",
      width: 400,
      height: 400,
    };
    await writeFile(
      resolve(directory, "content/work/map.json"),
      JSON.stringify({
        title,
        text: "A map that fits in a pocket.",
        player: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
        pictures: [pic, pic],
        steps: [{ text, pictures: [pic] }],
        links: [{ label: "Map", url: "https://example.com/map" }],
      }),
    );
    const built = build();
    expect(built.status, built.log).toBe(0);
    await withPreview(async (url) => {
      const plain = await browser.newPage({ javaScriptEnabled: false });
      await plain.goto(url);
      const link = plain.getByRole("link", {
        name: "Show thread, 1 more",
      });
      await expect(link).toHaveAttribute("href", "/post/map");
      await link.click();
      await expect(
        plain.getByRole("heading", { name: "Post", exact: true }),
      ).toBeVisible();
      await expect(plain.getByText(text)).toBeVisible();
      await expect(
        plain.getByRole("link", { name: `Map: ${title}` }),
      ).toBeVisible();
      await plain.getByRole("link", { name: "Back" }).click();
      await expect(plain).toHaveURL(url);
      await plain.close();
      const page = await browser.newPage();
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto(`${url}post/map`);
      const media = page.locator(".frame.shaped");
      await expect(media.getByRole("button")).toHaveCount(3);
      const spare = await page.evaluate(spareWidth);
      expect(spare).toBeGreaterThanOrEqual(0);
      const line = await page
        .locator("article.continues")
        .evaluate(lineStart);
      const post = await page.locator(".continues").boundingBox();
      const words = await page
        .locator(".continues .words")
        .boundingBox();
      expect(line).toBeGreaterThan(0);
      expect(line).toBeLessThan((words?.x ?? 0) - (post?.x ?? 0));
      await page
        .getByRole("button", { name: /^Open Fold each/ })
        .click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.close();
    }, 4181);
  });
});

test("keeps a hosted link through renaming", async ({
  page,
  request,
}, info) => {
  test.skip(
    info.project.name !== "desktop",
    "One hosted release covers every project.",
  );
  const person = await join();
  try {
    const docs = await draft(person, "I fold maps.");
    const id = `map-${unique()}`;
    const post = {
      id,
      title,
      pictures: [],
      steps: [{ text, pictures: [] }],
    };
    const address = `robin-${unique()}`;
    const home = `${PAGES}/${address}`;
    expect(
      (await save(person, { ...docs, work: [post] }, 0)).status(),
    ).toBe(200);
    expect((await publish(person, address)).status()).toBe(200);
    await page.goto(home);
    await page
      .getByRole("link", { name: "Show thread, 1 more" })
      .click();
    await expect(page.getByText(text)).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      page.url(),
    );
    const old = page.url();
    const next = { ...post, title: "Pocket maps" };
    const edit = { ...docs, work: [next] };
    expect((await save(person, edit, 1)).status()).toBe(200);
    expect((await publish(person, address)).status()).toBe(200);
    await page.goto(old);
    await expect(
      page.getByRole("heading", { name: next.title }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Back" }).click();
    await expect(page).toHaveURL(home);
    const work = [{ ...next, steps: [] }];
    expect((await save(person, { ...docs, work }, 2)).status()).toBe(
      200,
    );
    expect((await publish(person, address)).status()).toBe(200);
    expect((await request.get(old)).status()).toBe(404);
    expect((await save(person, edit, 3)).status()).toBe(200);
    expect((await publish(person, address)).status()).toBe(200);
    expect((await request.get(old)).status()).toBe(200);
    expect((await person.delete("/api/site/publish")).status()).toBe(
      200,
    );
    expect((await request.get(old)).status()).toBe(404);
  } finally {
    await person.dispose();
  }
});
