import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { imageDimensionsFromData } from "image-dimensions";
import profile from "#content/profile.json" with { type: "json" };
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
const last = "Put your folded map in a pocket.";
const coverFile = "cover/youtube-aqz-KE-bpKQ.jpg";
const SITE_ORIGIN = "https://robin.example";

function recordedBuild() {
  const code = [
    'import {readFile} from "node:fs/promises";',
    "const upstream = globalThis.fetch;",
    'const prefix = "https://i.ytimg.com/vi/";',
    "globalThis.fetch = async (url, init) =>",
    '  typeof url === "string" && url.startsWith(prefix)',
    '    ? new Response(await readFile("static/media/avatar.webp"))',
    "    : upstream(url, init);",
  ].join("\n");
  const preload = Buffer.from(code).toString("base64");
  return {
    ...process.env,
    NODE_OPTIONS: `--import=data:text/javascript;base64,${preload}`,
  };
}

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
        steps: [
          { text, pictures: [pic] },
          { text: last, pictures: [] },
        ],
        links: [{ label: "Map", url: "https://example.com/map" }],
      }),
    );
    const env = {
      ...recordedBuild(),
      WRAP_SITE_ORIGIN: SITE_ORIGIN,
    };
    const built = build(env);
    expect(built.status, built.log).toBe(0);
    const studio = resolve(directory, "studio-build");
    const editor = build({
      ...env,
      WRAP_APP: "studio",
      WRAP_BUILD_DIR: studio,
      WRAP_WORK_DIR: resolve(directory, "studio-work"),
    });
    expect(editor.status, editor.log).toBe(0);
    const image = await readFile(
      resolve(directory, "static/media/avatar.webp"),
    );
    expect(await readFile(resolve(studio, coverFile))).toEqual(image);
    expect(
      await readFile(resolve(directory, "build", coverFile)),
    ).toEqual(image);
    const rules = await readFile(
      resolve(directory, "build/_headers"),
      "utf8",
    );
    expect(rules).toContain("/*\n  Content-Usage: train-ai=n\n");
    expect(rules).toContain(
      "/about.txt\n  ! Content-Usage\n  Content-Usage: train-ai=y\n",
    );
    await withPreview(async (url) => {
      const plain = await browser.newPage({ javaScriptEnabled: false });
      await plain.goto(url);
      await expect(plain.getByText(text)).toBeVisible();
      await expect(plain.getByText(last)).toHaveCount(0);
      const about = await plain.request.get(`${url}about.txt`);
      expect(about.ok()).toBe(true);
      expect(await about.text()).toBe(
        `${profile.name}\n\n${profile.bio}\n\n${SITE_ORIGIN}/\n`,
      );
      const share = plain.locator('meta[property="og:image"]');
      const home = await share.getAttribute("content");
      const link = plain.getByRole("link", {
        name: "Show 1 more",
      });
      await expect(link).toHaveAttribute("href", "/post/map");
      await link.click();
      await expect(share).not.toHaveAttribute("content", home ?? "");
      const image = await share.getAttribute("content");
      const file = await plain.request.get(
        `${url}${image?.slice(SITE_ORIGIN.length + 1) ?? ""}`,
      );
      expect(file.headers()["content-type"]).toBe("image/jpeg");
      expect(imageDimensionsFromData(await file.body())).toMatchObject({
        type: "jpeg",
        width: 1200,
        height: 630,
      });
      await expect(
        plain.locator('script[type="application/ld+json"]'),
      ).toHaveCount(0);
      await expect(
        plain.getByRole("heading", { name: "Post", exact: true }),
      ).toBeVisible();
      await expect(plain.getByText(text)).toBeVisible();
      await expect(plain.getByText(last)).toBeVisible();
      await expect(
        plain.getByRole("link", { name: `Map: ${title}` }),
      ).toBeVisible();
      await plain
        .getByRole("link", { name: "Back to profile" })
        .click();
      await expect(plain).toHaveURL(url);
      await plain.close();
      const page = await browser.newPage();
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto(`${url}post/map`);
      const media = page.locator(".frame.shaped");
      await expect(media.getByRole("button")).toHaveCount(2);
      await expect(
        media.getByRole("link", { name: /^Play on/ }),
      ).toHaveCount(1);
      const spare = await page.evaluate(spareWidth);
      expect(spare).toBeGreaterThanOrEqual(0);
      const joined = page.locator("article.continues").first();
      const line = await joined.evaluate(lineStart);
      const post = await joined.boundingBox();
      const words = await joined.locator(".words").boundingBox();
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
}) => {
  const person = await join();
  try {
    const docs = await draft(person, "I fold maps.");
    const id = `map-${unique()}`;
    const post = {
      id,
      title,
      pictures: [],
      steps: [
        { text, pictures: [] },
        { text: last, pictures: [] },
      ],
    };
    const address = `robin-${unique()}`;
    const home = `${PAGES}/${address}`;
    expect(
      (await save(person, { ...docs, work: [post] }, 0)).status(),
    ).toBe(200);
    expect((await publish(person, address)).status()).toBe(200);
    await page.goto(home);
    await page.getByRole("link", { name: "Show 1 more" }).click();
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
    await page.getByRole("link", { name: "Back to profile" }).click();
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
    const hidden = { ...edit, work: [{ ...next, hidden: true }] };
    expect((await save(person, hidden, 4)).status()).toBe(200);
    expect((await publish(person, address)).status()).toBe(200);
    expect((await request.get(old)).status()).toBe(404);
    const html = await (await request.get(home)).text();
    expect(html).not.toContain(next.title);
    expect(html).not.toContain(last);
    expect((await save(person, edit, 5)).status()).toBe(200);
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

test("shows one step with its picture in Work", async ({ page }) => {
  const person = await join();
  try {
    const docs = await draft(person, "I fold maps.");
    const pic = docs.profile.avatar;
    const work = [
      {
        id: "map",
        title,
        pictures: [pic],
        steps: [
          { text, pictures: [pic] },
          { text: last, pictures: [] },
          { text: "Done", pictures: [] },
        ],
      },
      {
        id: "one",
        title: "One fold",
        steps: [{ text: "Fold once", pictures: [] }],
      },
    ];
    const address = `robin-${unique()}`;
    expect((await save(person, { ...docs, work }, 0)).status()).toBe(
      200,
    );
    expect((await publish(person, address)).status()).toBe(200);
    await page.goto(`${PAGES}/${address}`);
    await expect(page.getByText(text)).toBeVisible();
    await expect(page.getByText(last)).toHaveCount(0);
    await expect(page.getByText("Fold once")).toBeVisible();
    const more = page.getByRole("link", { name: /^Show \d more$/ });
    await expect(more).toHaveCount(1);
    await expect(more).toHaveText("Show 2 more");
    await page.getByRole("button", { name: `Open ${title}` }).click();
    const view = page.getByRole("dialog");
    await view
      .getByRole("button", { name: /^Next project: Fold each/ })
      .click();
    await expect(view.getByText(text)).toBeVisible();
    await view.getByRole("button", { name: "Close" }).click();
    const step = page.getByRole("button", { name: /^Open Fold each/ });
    await step.click();
    await expect(view.getByText(text)).toBeVisible();
    await view.getByRole("button", { name: "Close" }).click();
    await page.getByRole("tab", { name: "Media" }).click();
    await expect(step).toHaveCount(0);
  } finally {
    await person.dispose();
  }
});
