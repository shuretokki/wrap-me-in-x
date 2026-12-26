import {
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import hugeicons from "#lib/icons/hugeicons.json" with { type: "json" };
import lucide from "#lib/icons/lucide.json" with { type: "json" };
import phosphor from "#lib/icons/phosphor.json" with { type: "json" };
import pixelarticons from "#lib/icons/pixelarticons.json" with { type: "json" };
import {
  build,
  directory as dir,
  prepareContent,
  withPreview,
} from "./content-fixture";
import { githubRepo, publicActivity, RELEASE_URL } from "./github";
import { openTab } from "./tabs";

prepareContent();

test("fails a production build and names a project with a missing field", async () => {
  const bad = "content/work/broken-project.json";
  await writeFile(join(dir, bad), '{"name":"broken-project"}');
  const { status, log } = build();
  expect(status).not.toBe(0);
  expect(log).toContain(`Invalid /${bad}`);
});

test("fails a production build when colours are hard to read", async () => {
  await writeFile(
    join(dir, "content/look.json"),
    '{"light":{"accent":"#ffee88"}}',
  );
  const { status, log } = build();
  expect(status).not.toBe(0);
  expect(log).toContain("Invalid /content/look.json: light accent");
});

test("builds another person's site from content alone", async () => {
  const picture = {
    src: "/media/avatar.webp",
    alt: "Artwork",
    width: 400,
    height: 400,
  };
  await writeFile(
    join(dir, "content/profile.json"),
    JSON.stringify({
      name: "Robin Example",
      handle: "robin",
      bio: "Makes example things.",
      location: "Earth",
      url: "https://example.com/robin",
      since: "Here since 2026",
      banner: picture,
      avatar: picture,
    }),
  );
  await rm(join(dir, "content/work"), { recursive: true });
  await mkdir(join(dir, "content/work"));
  await writeFile(
    join(dir, "content/work/kite.json"),
    JSON.stringify({
      title: "kite",
      date: "2026-01",
      links: [{ url: "https://example.com/robin/kite" }],
      pictures: [picture],
    }),
  );
  expect(build().status).toBe(0);
  const html = await readFile(join(dir, "build/index.html"), "utf8");
  expect(html).toContain("<title>Robin Example · Portfolio");
  expect(html).toContain('content="Makes example things."');
  expect(html).toContain("1 post<");
  expect(html).not.toMatch(/class="[^"]*\bpost-count\b/);
  const assets = join(dir, "build/_app");
  const names = await readdir(assets, { recursive: true });
  const code = await Promise.all(
    names
      .filter((name) => /\.(?:js|json|css)$/.test(name))
      .map((name) => readFile(join(assets, name), "utf8")),
  );
  expect([html, ...code].join("\n")).not.toMatch(
    /robin\/lily|Robin Sample/,
  );
});

test("builds a site with a look of its own", async ({ page }) => {
  await writeFile(
    join(dir, "content/look.json"),
    JSON.stringify({
      bodyFont: "jersey-10",
      icons: "lucide",
      background: { effect: "none" },
      motion: "off",
      light: { page: "#fff8e7", accent: "#8a2be2" },
    }),
  );
  expect(build().status).toBe(0);
  const assets = await readdir(
    join(dir, "build/_app/immutable/assets"),
  );
  const fonts = assets.filter((name) => name.includes("woff2"));
  expect(fonts.join(" ")).toContain("jersey-10");
  expect(fonts.join(" ")).not.toContain("atkinson");
  const scripts = join(dir, "build/_app/immutable/chunks");
  const code = await Promise.all(
    (await readdir(scripts)).map((el) =>
      readFile(join(scripts, el), "utf8"),
    ),
  );
  // a page carries one set of icons.
  for (const pack of [pixelarticons, phosphor, hugeicons]) {
    expect(code.join("")).not.toContain(pack.star.shapes[0]?.attrs.d);
  }
  expect(code.join("")).toContain(lucide.star.shapes[0]?.attrs.d);
  await withPreview(async (url) => {
    await page.emulateMedia({ colorScheme: "light" });
    const asked: Array<string> = [];
    page.on("request", (req) => asked.push(req.url()));
    await page.goto(url);
    await expect(page.locator("canvas.background")).toHaveCount(0);
    await expect(page.locator(".place circle")).toHaveCount(1);
    await expect(
      page.locator("main canvas[data-printed]").first(),
    ).toBeAttached({ timeout: 20_000 });
    await expect(page.locator("html")).toHaveCSS(
      "background-color",
      "rgb(255, 248, 231)",
    );
    await expect(
      page.getByRole("link", { name: "example.com", exact: true }),
    ).toHaveCSS("color", "rgb(138, 43, 226)");
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(
      page.getByRole("button", { name: "Enable Motion" }),
    ).toBeVisible();
    expect(asked.join(" ")).not.toContain("github.com");
  });
});

test("shares GitHub data and loads activity on open", async ({
  page,
}) => {
  const file = join(dir, "content/profile.json");
  const profile = await readFile(file, "utf8");
  await writeFile(
    file,
    profile.replace(
      "{",
      '{"github":"robin","githubTab":{"shown":true},',
    ),
  );
  const post = join(dir, "content/work/lily-pond.json");
  const text = await readFile(post, "utf8");
  await writeFile(
    post,
    text.replace(
      "https://example.com/robin",
      "https://github.com/robin",
    ),
  );
  expect(build().status).toBe(0);
  let status = 200;
  let repoRequests = 0;
  let eventRequests = 0;
  let countRequests = 0;
  let calendarRequests = 0;
  const refusal = { message: "API rate limit exceeded" };
  const headers = { "access-control-allow-origin": "*" };
  await page.route("**/github.json", (route) => {
    calendarRequests += 1;
    return route.fulfill({
      json: {
        login: "robin",
        calendar: { total: 1, days: [1], from: "2025-12-21" },
      },
    });
  });
  await page.route("https://api.github.com/users/robin", (route) => {
    countRequests += 1;
    return route.fulfill({
      status,
      headers,
      json: status === 200 ? { public_repos: 1 } : refusal,
    });
  });
  await page.route(
    "https://api.github.com/users/robin/repos?*",
    (route) => {
      repoRequests += 1;
      return route.fulfill({
        status,
        headers,
        json:
          status === 200
            ? [
                githubRepo("lily-pond", {
                  stargazers_count: 77,
                  description: "<b>Plain text</b>",
                }),
              ]
            : refusal,
      });
    },
  );
  await page.route(
    "https://api.github.com/users/robin/events/public?*",
    (route) => {
      eventRequests += 1;
      return route.fulfill({ headers, json: publicActivity() });
    },
  );
  await withPreview(async (url) => {
    await page.goto(url);
    await expect(page.locator(".post-count")).toHaveText("3 Posts");
    await expect(
      page.getByText(/\d+ (Followers|Following)/i),
    ).toHaveCount(0);
    const stars = page.locator("article", { hasText: "lily-pond" });
    await expect(stars.getByText("77", { exact: true })).toBeVisible();
    expect(countRequests).toBe(0);
    expect(eventRequests).toBe(0);
    await openTab(page, "GitHub");
    const panel = page.getByRole("tabpanel", { name: "GitHub" });
    await expect(panel.getByText("1 public project")).toBeVisible();
    await expect(panel.getByText("77 total stars")).toBeVisible();
    await expect(panel.getByText("<b>Plain text</b>")).toBeVisible();
    await expect(panel.getByText("2 pushes")).toBeVisible();
    await expect(
      panel.getByRole("link", { name: /Released v1/ }),
    ).toHaveAttribute("href", RELEASE_URL);
    await expect(panel.getByText("unsafe")).toHaveCount(0);
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab").first()).toBeFocused();
    await page.keyboard.press("End");
    await expect(panel.getByText("77 total stars")).toBeVisible();
    await openTab(page, "Work");
    await openTab(page, "GitHub");
    await expect(panel.getByText("77 total stars")).toBeVisible();
    expect(eventRequests).toBe(1);
    expect(repoRequests).toBe(1);
    expect(calendarRequests).toBe(1);

    await page.reload();
    await expect(stars.getByText("77", { exact: true })).toBeVisible();
    await openTab(page, "GitHub");
    await expect(panel.getByText("77 total stars")).toBeVisible();
    expect(countRequests).toBe(1);
    expect(eventRequests).toBe(1);
    expect(repoRequests).toBe(1);
    expect(calendarRequests).toBe(2);

    await page.clock.install({ time: Date.now() + 3_600_001 });
    status = 403;
    const refused = page.waitForResponse(/api\.github\.com.*repos/);
    await page.reload();
    await refused;
    expect(repoRequests).toBe(2);
    await expect(stars).toBeVisible();
    await expect(stars.getByText("77", { exact: true })).toHaveCount(0);
    await openTab(page, "GitHub");
    await expect(
      panel.getByText("GitHub does not answer right now."),
    ).toBeVisible();
    await expect(
      panel.getByRole("link", { name: "See all on GitHub" }),
    ).toHaveAttribute("href", "https://github.com/robin");
  });
});

test("uses one hosted GitHub snapshot across three opens", async ({
  page,
}) => {
  const profile = join(dir, "content/profile.json");
  const text = await readFile(profile, "utf8");
  await writeFile(
    profile,
    text.replace("{", '{"github":"robin","githubTab":{"shown":true},'),
  );
  await writeFile(
    join(dir, "src/routes/+page.svelte"),
    `
<script lang="ts">
  import PersonPage from "../service/PersonPage.svelte";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>
<PersonPage site={data.site} origin={data.origin} path="/robin" />
`,
  );
  expect(build().status).toBe(0);

  let snapshots = 0;
  let external = 0;
  await page.route("https://api.github.com/**", (route) => {
    external += 1;
    return route.abort();
  });
  await page.route("**/robin/github.json", (route) => {
    snapshots += 1;
    return route.fulfill({
      json: {
        login: "finch",
        calendar: { total: 1, days: [1], from: "2025-12-21" },
        counts: { followers: 4321, following: 5 },
        projects: { repos: [githubRepo("lily-pond")], limited: false },
        events: [],
      },
    });
  });
  await withPreview(async (url) => {
    await page.goto(url);
    await expect(page.locator(".post-count")).toHaveText("3 Posts");
    for (let i = 0; i < 3; i += 1) {
      await openTab(page, "GitHub");
      const panel = page.getByRole("tabpanel", { name: "GitHub" });
      await expect(panel.getByText("1 public project")).toBeVisible();
      await expect(
        page.getByText(/\d+ (Followers|Following)/i),
      ).toHaveCount(0);
      const link = panel.getByRole("link", {
        name: "See all on GitHub",
      });
      await expect(link).toHaveAttribute(
        "href",
        "https://github.com/finch",
      );
      await openTab(page, "Work");
      expect(snapshots).toBe(1);
      expect(external).toBe(0);
    }
    await page.route("**/robin/github.json", (route) =>
      route.fulfill({ status: 404 }),
    );
    await page.reload();
    await openTab(page, "GitHub");
    await expect(
      page.getByText("GitHub is not connected right now."),
    ).toBeVisible();
    expect(external).toBe(0);
  });
});

test("shows posts from people who write no code", async ({ page }) => {
  await rm(join(dir, "content/work"), { recursive: true });
  await mkdir(join(dir, "content/work"));
  const picture = {
    src: "/media/avatar.webp",
    width: 400,
    height: 400,
  };
  const files = {
    festival: {
      title: "Harbour festival",
      date: "2099",
      pictures: Array.from({ length: 6 }, () => picture),
      credits: [{ label: "Client", value: "City" }],
    },
    essay: {
      title: "What the river remembers",
      links: [{ url: "https://medium.com/@robin/river" }],
    },
  };
  await Promise.all(
    Object.entries(files).map(([id, post]) =>
      writeFile(
        join(dir, `content/work/${id}.json`),
        JSON.stringify(post),
      ),
    ),
  );
  expect(build().status).toBe(0);
  await withPreview(async (url) => {
    await page.goto(url);
    const posts = page.locator("article");
    const tiles = posts.first().getByRole("button", { name: /^Open/ });
    await expect(tiles).toHaveCount(4);
    await expect(page.getByText("+2")).toBeVisible();
    await expect(page.getByText("GitHub stars")).toHaveCount(0);
    await expect(posts.last().getByRole("link")).toHaveAccessibleName(
      "Read: What the river remembers",
    );
    await page
      .getByRole("button", { name: "Open Harbour festival, picture 4" })
      .click();
    const view = page.getByRole("dialog");
    await expect(view.getByText("Client: City")).toBeVisible();
    const shape = await view
      .locator(".frame")
      .evaluate((el) => el.clientWidth / el.clientHeight);
    expect(shape).toBeCloseTo(1, 1);
    await page.keyboard.press("Escape");
    await openTab(page, "Media");
    await expect(page.locator(".grid button")).toHaveCount(6);
  });
});
