import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import {
  APP,
  draft,
  join,
  PAGES,
  publish,
  save,
  unique,
  upload,
} from "./service";
import { openSection } from "./studio-settings";

const WIDTH_PX = 320;
const HEIGHT_PX = 800;
const viewport = { width: WIDTH_PX, height: HEIGHT_PX };
const note = "A note from our workshop";
const pair = "A coat of paint";
const caption = "From our workshop.";
const footageTitle = "Workshop footage";

async function publishPosts() {
  const person = await join();
  try {
    const docs = await draft(person, "Notes and comparisons.");
    const after = docs.profile.avatar;
    const image = readFileSync(
      new URL("../../static/media/banner.webp", import.meta.url),
    );
    const res = await upload(person, image);
    expect(res.status()).toBe(200);
    const before: unknown = await res.json();
    const work = [
      {
        id: "note",
        text: note,
        pictures: [after],
        links: [{ url: "https://example.com" }],
      },
      {
        id: "pair",
        title: pair,
        text: caption,
        compare: true,
        pictures: [before, after],
      },
      {
        id: "single",
        title: "One picture",
        text: caption,
        compare: true,
        pictures: [after],
      },
      { id: "news", title: "Workshop news", text: caption },
      {
        id: "footage",
        title: footageTitle,
        text: "We paint a board and let it dry. ".repeat(28).trim(),
        player: "https://youtu.be/Example_-01",
        pictures: [before, after],
      },
    ];
    const address = `robin-${unique()}`;
    const saved = await save(person, { ...docs, work }, 0);
    expect(saved.status()).toBe(200);
    expect((await publish(person, address)).status()).toBe(200);
    return `${PAGES}/${address}`;
  } finally {
    await person.dispose();
  }
}

test("places titles above text across post types", async ({ page }) => {
  await page.goto(await publishPosts());
  for (const title of [pair, "One picture", "Workshop news"]) {
    const post = page.getByRole("article", { name: title });
    const heading = post.getByRole("heading", { name: title });
    await expect(heading).toHaveCSS("font-size", "24px");
    const pos = await heading.evaluate(
      (el) => el.getBoundingClientRect().top,
    );
    const text = await post
      .getByText(caption)
      .evaluate((el) => el.getBoundingClientRect().top);
    expect(pos).toBeLessThan(text);
    await expect(post.locator(".art h2")).toHaveCount(0);
  }
});

test("keeps joined picture proportions under CSP without scripts", async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    javaScriptEnabled: false,
    viewport,
  });
  try {
    const page = await ctx.newPage();
    const res = await page.goto(await publishPosts());
    expect(res?.headers()["content-security-policy"]).toMatch(
      /style-src [^;]+/,
    );
    const art = page
      .getByRole("article", { name: footageTitle })
      .locator(".art");
    expect(await art.getAttribute("style")).toBeNull();
    const box = await art.boundingBox();
    expect((box?.width ?? 0) / (box?.height ?? 1)).toBeCloseTo(2, 2);
  } finally {
    await ctx.close();
  }
});

test("tabs to and scrolls picture text without links", async ({
  page,
}) => {
  await page.setViewportSize(viewport);
  await page.goto(await publishPosts());
  await page
    .getByRole("button", { name: `Open ${footageTitle}, picture 1` })
    .click();
  const view = page.getByRole("dialog", { name: footageTitle });
  await expect(view).toHaveCSS("opacity", "1");
  const details = view.getByRole("region", { name: "Picture details" });
  await expect(details.getByRole("link")).toHaveCount(0);
  await view.getByRole("button", { name: "Next", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(details).toBeFocused();
  await expect(details).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("End");
  await expect
    .poll(() => details.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
});
test("opens an untitled post in Work, Media and its viewer", async ({
  page,
}) => {
  await page.goto(await publishPosts());
  const post = page.getByRole("article", { name: note });
  await expect(post.getByRole("heading")).toHaveCount(0);
  await expect(post.getByAltText(`Picture of ${note}`)).toBeVisible();
  const copy = post.getByRole("button", {
    name: `Copy link to ${note}`,
  });
  await expect(copy).toBeVisible();
  await post.getByRole("button", { name: `Open ${note}` }).click();
  const viewer = page.getByRole("dialog", { name: note });
  await expect(viewer).toBeVisible();
  await expect(viewer.getByRole("heading")).toHaveCount(0);
  await viewer.getByRole("button", { name: "Close" }).click();
  await page.getByRole("tab", { name: "Media" }).click();
  await expect(
    page.getByRole("button", { name: `Open ${note}` }),
  ).toBeVisible();
  for (const idx of [1, 2]) {
    await expect(
      page.getByRole("button", {
        name: `Open ${pair}, picture ${idx}`,
      }),
    ).toBeVisible();
  }
});

test("compares two pictures at 320 px with keys and a drag", async ({
  page,
}) => {
  await page.setViewportSize(viewport);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(await publishPosts());
  const name = `Compare before and after: ${pair}`;
  const slider = page.getByRole("slider", { name });
  await expect(page.getByRole("slider")).toHaveCount(1);
  await expect(slider).toHaveAttribute("aria-valuetext", "50% before");
  await slider.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuetext", "51% before");
  const post = page.getByRole("article", { name: pair });
  const image = post.getByAltText(`Picture of ${pair}`).first();
  const ratio = await image.evaluate((el) => {
    const width = Number(el.getAttribute("width"));
    const height = Number(el.getAttribute("height"));
    return width / height;
  });
  await slider.scrollIntoViewIfNeeded();
  const { left, top, width, height } = await slider.evaluate((el) => {
    const { left, top, width, height } = el.getBoundingClientRect();
    return { left, top, width, height };
  });
  expect(width / height).toBeCloseTo(ratio, 2);
  const y = top + height / 2;
  await page.mouse.move(left + width / 2, y);
  await page.mouse.down();
  await page.mouse.move(left + width * 0.75, y, { steps: 4 });
  await page.mouse.up();
  await expect(slider).toHaveAttribute(
    "aria-valuetext",
    /^7\d% before$/,
  );
  const widthPx = await page
    .locator("html")
    .evaluate((el) => el.scrollWidth);
  expect(widthPx).toBe(WIDTH_PX);
  const open = page.getByRole("button", {
    name: `Open ${pair}, picture 1`,
  });
  await open.click();
  await expect(page.getByRole("dialog", { name: pair })).toBeVisible();
});

test("keeps comparison controls in hosted Work pictures", async ({
  page,
}) => {
  await page.goto(`${APP}/studio`);
  const view = page.frameLocator('iframe[title="Your page"]');
  await expect(view.locator("#profile-name")).toBeVisible();
  await openSection(page, "Work", "Text");
  await page.getByRole("button", { name: "Add post" }).click();
  await page
    .getByRole("menuitem", { name: "Before and after" })
    .click();
  await openSection(page, "Work", "Pictures");
  const box = page.getByRole("region", {
    name: "Pictures",
    exact: true,
  });
  await expect(box.getByRole("listitem")).toHaveCount(2);
  const field = box.getByLabel("Before and after");
  await expect(field).toBeChecked();
  await field.uncheck();
  await openSection(page, "Work", "Text");
  await openSection(page, "Work", "Pictures");
  await expect(field).not.toBeChecked();
});

test("shows both pictures side by side without scripts", async ({
  browser,
}) => {
  const url = await publishPosts();
  const ctx = await browser.newContext({
    javaScriptEnabled: false,
    viewport,
  });
  try {
    const page = await ctx.newPage();
    await page.goto(url);
    const post = page.getByRole("article", { name: pair });
    await expect(post.getByRole("slider")).toHaveCount(0);
    const style = await post.locator(".compare").getAttribute("style");
    expect(style).toBeNull();
    await expect(post.getByText("Before")).toBeVisible();
    await expect(post.getByText("After")).toBeVisible();
    const pictures = post.getByAltText(`Picture of ${pair}`);
    await expect(pictures).toHaveCount(2);
    const before = await pictures.first().boundingBox();
    const after = await pictures.last().boundingBox();
    expect(before?.width ?? 0).toBeGreaterThan(0);
    expect(after?.x ?? 0).toBeGreaterThan(before?.x ?? 0);
    expect(after?.y).toBe(before?.y);
  } finally {
    await ctx.close();
  }
});
