import { expect, test } from "@playwright/test";
import type { Browser, Page } from "@playwright/test";
import {
  APP,
  draft,
  join,
  PAGES,
  publish,
  save,
  unique,
} from "./service";

const YOUTUBE_SHARE = "https://youtu.be/Example_-01";

const providers = [
  {
    name: "YouTube",
    share: YOUTUBE_SHARE,
    host: "www.youtube-nocookie.com",
  },
  {
    name: "Vimeo",
    share: "https://vimeo.com/123456",
    host: "player.vimeo.com",
  },
  {
    name: "Spotify",
    share: "https://open.spotify.com/track/0123456789abcdefghijkl",
    host: "open.spotify.com",
  },
  {
    name: "SoundCloud",
    share: "https://soundcloud.com/robin/flight",
    host: "w.soundcloud.com",
  },
];

async function routePlayers(page: Page) {
  const hits: Array<string> = [];
  for (const { host } of providers) {
    await page.route(`https://${host}/**`, (route) => {
      hits.push(host);
      return route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Test player</title>",
      });
    });
  }
  return hits;
}

async function mockCover(page: Page) {
  await page.route("**/cover/vimeo-*.jpg", (route) =>
    route.fulfill({ status: 404 }),
  );
  await page.route("**/cover/youtube-*.jpg", (route) =>
    route.fulfill({ path: "static/media/avatar.webp" }),
  );
}

async function checkPlainCover(browser: Browser, url: string) {
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    await mockCover(page);
    await page.route(YOUTUBE_SHARE, (route) =>
      route.fulfill({
        contentType: "text/plain",
        body: "Shared video",
      }),
    );
    await page.goto(url);
    const cover = page.getByRole("link", {
      name: "Play on YouTube: Post 1",
    });
    await expect(cover.locator("img")).toHaveAttribute(
      "src",
      "/cover/youtube-Example_-01.jpg",
    );
    await cover.click();
    await expect(page).toHaveURL(YOUTUBE_SHARE);
    await expect(page.locator("body")).toHaveText("Shared video");
  } finally {
    await page.close();
  }
}

async function checkModifiedCover(page: Page) {
  const url = new URL("/favicon.svg", PAGES);
  url.searchParams.set("share", YOUTUBE_SHARE);
  const local = url.href;
  await page
    .context()
    .route(local, (route) => route.fulfill({ body: "Shared video" }));
  const link = page.getByRole("link", {
    name: "Play on YouTube: Post 1",
  });
  await expect(link).toHaveAttribute("href", YOUTUBE_SHARE);
  await link.evaluate((el, url) => el.setAttribute("href", url), local);
  const [tab] = await Promise.all([
    page.context().waitForEvent("page", { timeout: 5000 }),
    link.click({ modifiers: ["ControlOrMeta"] }),
  ]);
  await expect(tab).toHaveURL(local);
  await tab.close();
  await link.evaluate(
    (el, url) => el.setAttribute("href", url),
    YOUTUBE_SHARE,
  );
  await expect(page.locator("iframe")).toHaveCount(0);
}

test("rejects invalid cover paths on Studio and Pages", async ({
  request,
}) => {
  for (const origin of [APP, PAGES]) {
    const res = await request.get(`${origin}/cover/spotify-song.jpg`);
    expect(res.status()).toBe(404);
    expect(res.headers()["cache-control"]).toBe("no-store");
    const unsupported = await request.post(
      `${origin}/cover/vimeo-123456.jpg`,
      { headers: { origin } },
    );
    expect(unsupported.status()).toBe(404);
  }
});

test("opens one published player at a time in its own box", async ({
  browser,
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const hits = await routePlayers(page);
  await mockCover(page);
  const external: Array<string> = [];
  page.on("request", (req) => {
    const origin = new URL(req.url()).origin;
    if (origin !== PAGES) {
      external.push(origin);
    }
  });
  const person = await join();
  const address = `robin-${unique()}`;
  const docs = await draft(person, "Video and sound.");
  const entries = [...providers, ...providers.slice(0, 1)].map(
    (p, i) => ({ ...p, title: `Post ${i + 1}` }),
  );
  const count = entries.length;
  const work = entries.map(({ title, share }, i) => ({
    id: `post-${i + 1}`,
    ...(i === 0 ? { text: title } : { title, text: `About ${title}` }),
    player: share,
  }));
  expect((await save(person, { ...docs, work }, 0)).status()).toBe(200);
  expect((await publish(person, address)).status()).toBe(200);
  const url = `${PAGES}/${address}`;
  const live = await page.goto(url);
  const csp = live?.headers()["content-security-policy"];
  const allow = providers.map(({ host }) => `https://${host}`);
  const match = csp?.match(/frame-src ([^;]+)/)?.[1];
  expect(match).toBe(allow.join(" "));
  const html = await live?.text();
  expect(html).not.toContain("Press Play to connect to ");
  expect(html).not.toContain("Open on ");
  expect(html).not.toContain("<iframe");
  await expect(page.locator("article .words h2")).toHaveCount(
    count - 1,
  );
  const video = page.getByRole("article", {
    name: "Post 2",
    exact: true,
  });
  await expect(video.locator(".words > :is(h2, .text)")).toHaveText([
    "Post 2",
    "About Post 2",
  ]);
  await expect(page.locator("iframe")).toHaveCount(0);
  const cover = page.locator(
    'img[src="/cover/youtube-Example_-01.jpg"]',
  );
  await expect(cover).toHaveCount(2);
  await expect
    .poll(() =>
      cover
        .first()
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  const vimeo = page.getByRole("link", {
    name: "Play on Vimeo: Post 2",
  });
  await expect(vimeo).toHaveText("Vimeo");
  expect(external).toEqual([]);
  expect(hits).toEqual([]);
  await checkPlainCover(browser, url);
  await checkModifiedCover(page);

  const played: Array<string> = [];
  for (const { name, host, share, title } of entries) {
    const play = page.getByRole("link", {
      name: `Play on ${name}: ${title}`,
      exact: true,
    });
    await expect(play).toHaveAttribute("href", share);
    const post = page.getByRole("article", {
      name: title,
      exact: true,
    });
    const box = post.locator(".player");
    const size = await box.evaluate((el) => [
      el.clientWidth,
      el.clientHeight,
    ]);
    expect(size[0]).toBeGreaterThanOrEqual(280);
    expect(size[0]).toBeLessThanOrEqual(288);
    if (name === "YouTube") {
      expect(size[1]).toBeGreaterThanOrEqual(200);
    }
    if (info.project.name === "narrow-touch") {
      await play.tap();
    } else {
      await play.press("Enter");
    }
    const frame = page.locator("iframe");
    await expect(frame).toHaveCount(1);
    await expect(frame).toHaveAttribute(
      "title",
      `${name} player: ${title}`,
    );
    await expect(frame).toBeFocused();
    played.push(host);
    await expect.poll(() => hits.slice()).toEqual(played);
    const after = await box.evaluate((el) => [
      el.clientWidth,
      el.clientHeight,
    ]);
    expect(after).toEqual(size);
    const plays = page.getByRole("link", { name: /^Play on / });
    await expect(plays).toHaveCount(count - 1);
  }
  await page.getByRole("tab", { name: "Media" }).click();
  await expect(page.getByText("No pictures yet")).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  await person.dispose();
});

test("tries a new player in hosted Studio", async ({ page }) => {
  const hits = await routePlayers(page);
  await mockCover(page);
  await page.goto(`${APP}/studio`);
  const preview = page.frameLocator('iframe[title="Your page"]');
  await expect(preview.locator("#profile-name")).toBeVisible();
  await page.getByRole("button", { name: "Work", exact: true }).click();
  await page.getByRole("button", { name: "Add post" }).click();
  await page.getByRole("menuitem", { name: "Project" }).click();
  const tab = page.getByRole("button", {
    name: "Video or sound",
    exact: true,
  });
  if (await tab.isVisible()) {
    await tab.click();
  }
  const group = page.getByRole("region", { name: "Video or sound" });
  const field = group.getByLabel("Address");
  await field.fill("https://example.com/video");
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await page.getByRole("button", { name: "1 to fix" }).click();
  const fix = page.getByRole("button", {
    name: /Video or sound.*Take me there/,
  });
  await fix.click();
  await expect(field).toBeFocused();
  await field.fill("https://vimeo.com/123456");
  await expect(group.getByText("Found Vimeo.")).toBeVisible();
  const close = page.getByRole("button", { name: "Close settings" });
  const hasSheet = await close.isVisible();
  if (hasSheet) {
    await close.click();
    await expect(close).toBeHidden();
  }

  const play = preview.getByRole("link", {
    name: "Play on Vimeo: New post",
  });
  await play.click();
  await expect(preview.locator("iframe")).toHaveCount(0);
  expect(hits).toEqual([]);
  if (hasSheet) {
    await close.click();
    await expect(close).toBeHidden();
  }
  const mode = page.getByRole("button", {
    name: "Use as a visitor",
  });
  await mode.click();
  await play.click();
  const frame = preview.locator("iframe");
  const title = "Vimeo player: New post";
  await expect(frame).toHaveAttribute("title", title);
  await expect(frame).toBeFocused();
  await expect.poll(() => hits.slice()).toEqual(["player.vimeo.com"]);
  await mode.click();
  await expect(frame).toHaveCount(0);
  await expect(play).toBeVisible();
});
