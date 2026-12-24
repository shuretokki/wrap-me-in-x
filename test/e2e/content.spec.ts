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
  const bad = "content/projects/broken-project.json";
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
  await rm(join(dir, "content/projects"), { recursive: true });
  await mkdir(join(dir, "content/projects"));
  await writeFile(
    join(dir, "content/projects/kite.json"),
    JSON.stringify({
      name: "kite",
      date: "2026-01-02",
      text: "Flies.",
      madeWith: "Paper",
      stars: 1,
      url: "https://example.com/robin/kite",
      picture,
    }),
  );
  expect(build().status).toBe(0);
  const html = await readFile(join(dir, "build/index.html"), "utf8");
  expect(html).toContain("<title>Robin Example · Portfolio");
  expect(html).toContain('content="Makes example things."');
  expect(html).toContain("1 project<");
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
      background: "plain",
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
  await withPreview(async (url) => {
    await page.emulateMedia({ colorScheme: "light" });
    const asked: Array<string> = [];
    page.on("request", (req) => asked.push(req.url()));
    await page.goto(url);
    await expect(page.locator("canvas.clouds")).toHaveCount(0);
    await expect(
      page.locator("main canvas[data-printed]").first(),
    ).toBeAttached({ timeout: 20_000 });
    await expect(page.locator("html")).toHaveCSS(
      "background-color",
      "rgb(255, 248, 231)",
    );
    await expect(
      page.getByRole("link", { name: "example.com/robin" }),
    ).toHaveCSS("color", "rgb(138, 43, 226)");
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(
      page.getByRole("button", { name: "Enable Motion" }),
    ).toBeVisible();
    expect(asked.join(" ")).not.toContain("github.com");
  });
});

test("shows live GitHub numbers over stored ones", async ({ page }) => {
  const file = join(dir, "content/profile.json");
  const profile = await readFile(file, "utf8");
  await writeFile(file, profile.replace("{", '{"github":"robin",'));
  expect(build().status).toBe(0);
  let status = 200;
  const refusal = { message: "API rate limit exceeded" };
  const headers = { "access-control-allow-origin": "*" };
  await page.route("https://api.github.com/users/robin", (route) =>
    route.fulfill({
      status,
      headers,
      json:
        status === 200 ? { followers: 4321, following: 5 } : refusal,
    }),
  );
  await page.route(
    "https://api.github.com/users/robin/repos?*",
    (route) =>
      route.fulfill({
        status,
        headers,
        json:
          status === 200
            ? [
                {
                  html_url: "https://example.com/Robin/lily-pond",
                  stargazers_count: 77,
                },
              ]
            : refusal,
      }),
  );
  await withPreview(async (url) => {
    await page.goto(url);
    await expect(page.getByText("4321 Followers")).toBeVisible();
    await expect(page.getByText("5 Following")).toBeVisible();
    const stars = page.getByRole("link", { name: "77 GitHub stars" });
    await expect(stars.locator("[data-letter]")).toHaveText(["7", "7"]);
    status = 403;
    const refused = page.waitForResponse(/api\.github\.com.*repos/);
    await page.reload();
    await refused;
    await expect(page.getByText("34 Followers")).toBeVisible();
    await expect(page.getByText("4321 Followers")).toHaveCount(0);
  });
});
