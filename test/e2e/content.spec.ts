import { expect, test } from "@playwright/test";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { githubRepo, publicActivity, RELEASE_URL } from "./github";
import { openTab } from "./tabs";
import hugeicons from "../../src/lib/icons/hugeicons.json" with { type: "json" };
import lucide from "../../src/lib/icons/lucide.json" with { type: "json" };
import phosphor from "../../src/lib/icons/phosphor.json" with { type: "json" };
import pixelarticons from "../../src/lib/icons/pixelarticons.json" with { type: "json" };

const PREVIEW_PORT = 4174;
const SOURCES = [
  "src",
  "content",
  "static",
  "tools",
  "vite.config.ts",
  "tsconfig.json",
  "package.json",
];

let dir = "";
const vite = () => join(dir, "node_modules/vite/bin/vite.js");

function build() {
  const run = spawnSync(process.execPath, [vite(), "build"], {
    cwd: dir,
    encoding: "utf8",
    timeout: 60_000,
  });
  expect(run.error).toBeUndefined();
  return {
    status: run.status,
    log: `${run.stdout}\n${run.stderr}`,
  };
}

async function withPreview(visit: (url: string) => Promise<void>) {
  const server = spawn(
    process.execPath,
    [
      vite(),
      "preview",
      "--host",
      "127.0.0.1",
      "--port",
      String(PREVIEW_PORT),
      "--strictPort",
    ],
    { cwd: dir, stdio: "ignore" },
  );
  try {
    const url = `http://127.0.0.1:${PREVIEW_PORT}/`;
    await expect
      .poll(async () =>
        fetch(url).then(
          (res) => res.ok,
          () => false,
        ),
      )
      .toBe(true);
    await visit(url);
  } finally {
    server.kill();
    await once(server, "exit");
  }
}

test.beforeEach(async ({ browserName: _ }, info) => {
  test.skip(
    info.project.name !== "desktop",
    "One production build covers every browser project.",
  );
  info.setTimeout(90_000);
  const root = fileURLToPath(new URL("../../", import.meta.url));
  dir = await mkdtemp(join(tmpdir(), "portfolio-content-"));
  await Promise.all(
    SOURCES.map((path) =>
      cp(join(root, path), join(dir, path), { recursive: true }),
    ),
  );
  await symlink(
    join(root, "node_modules"),
    join(dir, "node_modules"),
    "junction",
  );
});

test.afterEach(async () => {
  if (dir !== "") {
    await rm(dir, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 200,
    });
    dir = "";
  }
});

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
      following: 1,
      followers: 2,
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
  const refusal = { message: "API rate limit exceeded" };
  const headers = { "access-control-allow-origin": "*" };
  await page.route("https://api.github.com/users/robin", (route) =>
    route.fulfill({
      status,
      headers,
      json:
        status === 200
          ? { followers: 4321, following: 5, public_repos: 1 }
          : refusal,
    }),
  );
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
    await expect(page.getByText("4321 Followers")).toBeVisible();
    await expect(page.getByText("5 Following")).toBeVisible();
    const stars = page.locator("article", { hasText: "lily-pond" });
    await expect(stars.getByText("77", { exact: true })).toBeVisible();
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
    expect(eventRequests).toBe(1);
    expect(repoRequests).toBe(1);
    status = 403;
    const refused = page.waitForResponse(/api\.github\.com.*repos/);
    await page.reload();
    await refused;
    await expect(page.getByText("34 Followers")).toBeVisible();
    await expect(page.getByText("4321 Followers")).toHaveCount(0);
    await expect(page.getByText("GitHub stars")).toHaveCount(0);
    await openTab(page, "GitHub");
    await expect(
      panel.getByText("GitHub does not answer right now."),
    ).toBeVisible();
    await expect(
      panel.getByRole("link", { name: "See all on GitHub" }),
    ).toHaveAttribute("href", "https://github.com/robin");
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
    await openTab(page, "Pictures");
    await expect(page.locator(".grid button")).toHaveCount(6);
  });
});
