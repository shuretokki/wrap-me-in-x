import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import {
  APP,
  draft,
  join,
  PAGES,
  publish,
  save,
  unique,
} from "./service";

test.beforeEach(({ browserName: _ }, info) => {
  test.skip(
    info.project.name !== "desktop",
    "Our server answers every browser alike.",
  );
});

const providers = [
  {
    name: "YouTube",
    share: "https://youtu.be/Example_-01",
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

test("opens one published player at a time in its own box", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const hits = await routePlayers(page);
  const person = await join();
  const address = `robin-${unique()}`;
  const docs = await draft(person, "Video and sound.");
  const entries = [...providers, ...providers.slice(0, 1)].map(
    (p, i) => ({ ...p, title: `Post ${i + 1}` }),
  );
  const count = entries.length;
  const work = entries.map(({ title, share }, i) => ({
    id: `post-${i + 1}`,
    ...(i === 0 ? { text: title } : { title }),
    player: share,
  }));
  expect((await save(person, { ...docs, work }, 0)).status()).toBe(200);
  expect((await publish(person, address)).status()).toBe(200);
  const live = await page.goto(`${PAGES}/${address}`);
  const csp = live?.headers()["content-security-policy"];
  const allow = providers.map(({ host }) => `https://${host}`);
  const match = csp?.match(/frame-src ([^;]+)/)?.[1];
  expect(match).toBe(allow.join(" "));
  const html = await live?.text();
  expect(html).toContain("Press Play to connect to ");
  expect(html).not.toContain("<iframe");
  await expect(page.locator("article h2.plain")).toHaveCount(count - 1);
  await expect(page.locator("iframe")).toHaveCount(0);
  expect(hits).toEqual([]);

  const played: Array<string> = [];
  for (const { name, host, share, title } of entries) {
    const open = page.getByRole("link", {
      name: `Open on ${name}: ${title}`,
      exact: true,
    });
    await expect(open).toHaveAttribute("href", share);
    const post = page.locator("article", { has: open });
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
    const play = page.getByRole("button", {
      name: `Play on ${name}: ${title}`,
      exact: true,
    });
    const note =
      `Press Play to connect to ${name}.` +
      (name === "Spotify" ? " It may set cookies." : "");
    await expect(post.getByText(note)).toBeVisible();
    await expect(play).toHaveAccessibleDescription(note);
    await play.press("Enter");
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
    const plays = page.getByRole("button", { name: /^Play on / });
    await expect(plays).toHaveCount(count - 1);
  }
  await page.getByRole("tab", { name: "Media" }).click();
  await expect(page.getByText("No pictures yet")).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("tries a new player in hosted Studio", async ({ page }) => {
  const hits = await routePlayers(page);
  await page.goto(`${APP}/studio`);
  const preview = page.frameLocator('iframe[title="Your page"]');
  await expect(preview.locator("#profile-name")).toBeVisible();
  await page.getByRole("button", { name: "Work", exact: true }).click();
  await page.getByRole("button", { name: "Add post" }).click();
  await page.getByRole("menuitem", { name: "Project" }).click();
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

  const play = preview.getByRole("button", {
    name: "Play on Vimeo: New post",
  });
  await play.click();
  await expect(preview.locator("iframe")).toHaveCount(0);
  expect(hits).toEqual([]);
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
