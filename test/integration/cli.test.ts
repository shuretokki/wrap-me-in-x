import { expect, test } from "bun:test";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import {
  cpSync,
  mkdirSync,
  renameSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { connect } from "node:net";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { z } from "zod";
import { parseJson } from "#boundary/json.ts";
import {
  readText,
  hasPictureFile,
  listDirectory,
} from "#boundary/site-files.ts";
import {
  makeWorkspace,
  removeWorkspace,
} from "#boundary/site-output.ts";

const appRoot = resolve(import.meta.dirname, "../..");
const cliPath = join(appRoot, "tools/cli/bin.mjs");
const COMMAND_TIMEOUT_MS = 60_000;
const TEST_TIMEOUT_MS = 3 * COMMAND_TIMEOUT_MS;

function listening(url: string) {
  const addr = new URL(url);
  return new Promise<boolean>((done) => {
    const sock = connect(Number(addr.port), addr.hostname);
    sock.once("connect", () => {
      sock.destroy();
      done(true);
    });
    sock.once("error", () => done(false));
  });
}

async function runPreview(site: string) {
  const child = spawn("node", [cliPath, "dev", site, "--json"], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  const closed = once(child, "close");
  const lines = createInterface({ input: child.stdout });
  let count = 0;
  lines.on("line", () => {
    count += 1;
  });
  let url: string;
  try {
    const sig = AbortSignal.timeout(COMMAND_TIMEOUT_MS);
    const rows: Array<unknown> = await Promise.race([
      once(lines, "line", { signal: sig }),
      closed.then(() => []),
    ]);
    const [line] = rows;
    if (typeof line !== "string") {
      throw new Error("CLI exited before preview readiness");
    }
    const shape = z.strictObject({
      ok: z.literal(true),
      command: z.literal("dev"),
      url: z.url(),
    });
    const doc = parseJson(line, shape);
    if (doc.isErr()) {
      throw new Error(doc.error);
    }
    url = doc.value.url;
    expect(await listening(url)).toBe(true);
  } finally {
    child.kill("SIGKILL");
    await closed;
  }
  expect(count).toBe(1);
  expect(await listening(url)).toBe(false);
}

function invoke(args: Array<string>) {
  return spawnSync("node", [cliPath, ...args], {
    encoding: "utf8",
    timeout: COMMAND_TIMEOUT_MS,
  });
}

function run(command: string, dir: string, flags: Array<string> = []) {
  const res = invoke([command, dir, ...flags, "--json"]);
  if (res.status !== 0) {
    throw new Error(res.error?.message ?? res.stderr);
  }
  const shape = z.object({
    ok: z.literal(true),
    command: z.literal(command),
  });
  expect(parseJson(res.stdout, shape).isOk()).toBe(true);
}

test("prints help to stdout when arguments are absent", () => {
  const res = invoke([]);
  expect(res.status).toBe(2);
  expect(res.stdout).toContain("Usage: wrap-me-in-x");
  expect(res.stderr).toBe("");
});

test("reports invalid starter flags", () => {
  const dir = makeWorkspace();
  try {
    const site = join(dir, "site");
    const res = invoke([
      "new",
      site,
      "--name",
      "Alex",
      "--handle",
      "alex",
      "--url",
      "http://x.com",
      "--bio",
      " ",
      "--json",
    ]);
    expect(res.status).toBe(2);
    const expected = {
      ok: false,
      command: "new",
      problems: [
        {
          file: "content/profile.json",
          field: "--bio",
          message: "--bio must contain text",
        },
        {
          file: "content/profile.json",
          field: "--url",
          message: "--url must be an https:// address",
        },
      ],
    };
    expect(res.stdout.trim()).toBe(JSON.stringify(expected));
    expect(listDirectory(site).isErr()).toBe(true);
  } finally {
    removeWorkspace(dir);
  }
});

test(
  "stops previews with their CLI and reuses site work files",
  async () => {
    const dir = makeWorkspace();
    const site = join(dir, "site");
    const hash = createHash("sha256").update(site).digest("hex");
    const work = join(appRoot, ".svelte-kit", `dev-${hash}`);
    try {
      run("new", site, ["--name", "Alex", "--handle", "alex"]);
      await runPreview(site);
      expect(listDirectory(work).isOk()).toBe(true);
      await runPreview(site);
      expect(listDirectory(work).isOk()).toBe(true);
    } finally {
      removeWorkspace(work);
      removeWorkspace(dir);
    }
  },
  TEST_TIMEOUT_MS,
);

test(
  "creates, validates and builds an external site",
  () => {
    const dir = makeWorkspace();
    try {
      const site = join(dir, "site");
      run("new", site, [
        "--name",
        "Alex Vale",
        "--handle",
        "alex",
        "--yes",
      ]);
      const media = join(site, "static/media");
      const file = join(site, "content/work/bookbinder.json");
      renameSync(
        join(media, "bookbinder.webp"),
        join(media, "own-picture.webp"),
      );
      const post = readText(file).unwrapOr("");
      writeFileSync(
        file,
        post.replace("bookbinder.webp", "own-picture.webp"),
      );
      run("validate", site);
      const args = ["build", site, "--out", site, "--json"];
      const bad = invoke(args);
      expect(bad.status).toBe(1);
      expect(bad.stderr.trim()).toBe(
        `Output must be empty or a site build: ${site}`,
      );
      run("build", site);
      const out = join(site, "build");
      const html = readText(join(out, "index.html")).unwrapOr("");
      expect(html).toContain("<title>Alex Vale · Portfolio");
      expect(html).not.toContain("Robin Example");
      const pic = hasPictureFile(
        join(out, "media"),
        "own-picture.webp",
      );
      expect(pic.unwrapOr(false)).toBe(true);
      expect(readText(join(out, "_headers")).isOk()).toBe(true);
      const robots = readText(join(out, "robots.txt")).unwrapOr("");
      expect(robots).not.toContain("Sitemap");
      const page = join(out, "privacy.html");
      const words = "tap Play";
      const plain = readText(page).unwrapOr("");
      expect(plain).toContain("<h1>Privacy</h1>");
      expect(plain).not.toContain("GitHub in hosted studio");
      expect(plain).not.toContain(words);
      const video = join(site, "content/work/video.json");
      writeFileSync(
        video,
        '{"title":"Video","player":"https://vimeo.com/123456"}',
      );
      run("build", site, ["--origin", "https://alex.example"]);
      expect(readText(page).unwrapOr("")).toContain(words);
      const map = readText(join(out, "sitemap.xml")).unwrapOr("");
      expect(map).toContain("<loc>https://alex.example/privacy</loc>");
      const lost = readText(join(out, "404.html")).unwrapOr("");
      expect(lost).toContain("Page not found");
      const admin = listDirectory(join(out, "admin"));
      expect(admin.isErr()).toBe(true);
      writeFileSync(
        join(site, "package.json"),
        '{"repository":"github:alex/home"}',
      );
      run("build", site);
      const cfg = readText(join(out, "admin/config.yml")).unwrapOr("");
      expect(cfg).toContain("  repo: alex/home\n");
    } finally {
      removeWorkspace(dir);
    }
  },
  TEST_TIMEOUT_MS,
);

test("runs as an installed dependency of a site", () => {
  const dir = makeWorkspace();
  try {
    const pkg = join(dir, "node_modules/wrap-me-in-x");
    mkdirSync(pkg, { recursive: true });
    for (const name of ["src", "tools", "content", "package.json"]) {
      cpSync(join(appRoot, name), join(pkg, name), { recursive: true });
    }
    symlinkSync(
      join(appRoot, "node_modules"),
      join(pkg, "node_modules"),
      "junction",
    );
    const res = spawnSync(
      "node",
      [join(pkg, "tools/cli/bin.mjs"), "validate", appRoot, "--json"],
      { encoding: "utf8", timeout: COMMAND_TIMEOUT_MS },
    );
    expect(res.stderr).not.toContain("ERR_");
    expect(res.status).toBe(0);
  } finally {
    removeWorkspace(dir);
  }
});
