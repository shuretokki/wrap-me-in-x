import { expect, test } from "bun:test";
import { spawn, spawnSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { z } from "zod";

const root = resolve(import.meta.dirname, "../..");
const PORT = "4178";
const APP = `http://localhost:${PORT}`;
const PAGES = `http://127.0.0.1:${PORT}`;
const DATABASE = "00000000-0000-4000-8000-000000000001";
const START_TIMEOUT_MS = 60_000;
const POLL_MS = 250;
const TEST_TIMEOUT_MS = 180_000;

const settings = {
  ...process.env,
  WRAP_APP: "service",
  WRAP_WORK_DIR: "node_modules/.cache/release",
  WRAP_APP_ORIGIN: APP,
  WRAP_PAGES_ORIGIN: PAGES,
  BETTER_AUTH_SECRET: randomBytes(32).toString("base64"),
  GITHUB_CLIENT_ID: "none",
  GITHUB_CLIENT_SECRET: "none",
};
const vite = ["node_modules/vite/bin/vite.js"];
const sandbox = ["--mode", "sandbox"];

function build() {
  const res = spawnSync("node", [...vite, "build", ...sandbox], {
    cwd: root,
    encoding: "utf8",
    env: settings,
  });
  expect(res.status, res.stderr).toBe(0);
}

async function serve(run: () => Promise<void>) {
  const host = ["--host", "127.0.0.1", "--port", PORT, "--strictPort"];
  const child = spawn(
    "node",
    [...vite, "preview", ...sandbox, ...host],
    { cwd: root, env: settings, stdio: "ignore" },
  );
  const closed = once(child, "close");
  try {
    const end = Date.now() + START_TIMEOUT_MS;
    const ready = () =>
      fetch(`${PAGES}/nobody`).then(
        () => true,
        () => false,
      );
    while (!(await ready())) {
      expect(Date.now()).toBeLessThan(end);
      await Bun.sleep(POLL_MS);
    }
    await run();
  } finally {
    child.kill("SIGKILL");
    await closed;
  }
}

const node = (...args: Array<string>) =>
  spawnSync("node", args, { cwd: root, encoding: "utf8" });

function checkUpload(id: string, files: Array<string>) {
  const dir = mkdtempSync(join(tmpdir(), "upload-"));
  const where = ["--local", "--persist-to", dir];
  try {
    const sent = node("tools/release/upload.mjs", "probe", ...where);
    expect(sent.status, sent.stderr).toBe(0);
    for (const key of [`releases/${id}`, files.at(-1) ?? ""]) {
      const got = node(
        "node_modules/wrangler/bin/wrangler.js",
        "r2",
        "object",
        "get",
        `probe/${key}`,
        ...where,
        "--file",
        join(dir, "got"),
      );
      expect(got.status, got.stderr).toBe(0);
    }
  } finally {
    rmSync(dir, { recursive: true });
  }
}

async function publish(address: string) {
  const joined = await fetch(`${APP}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { origin: APP, "content-type": "application/json" },
    body: JSON.stringify({
      name: "Robin",
      email: `${address}@robin.example`,
      password: randomUUID(),
    }),
  });
  expect(joined.status).toBe(200);
  const cookie = joined.headers
    .getSetCookie()
    .map((el) => el.split(";")[0])
    .join("; ");
  const headers = { origin: APP, cookie };
  const sent = await fetch(`${APP}/api/pictures`, {
    method: "POST",
    headers: { ...headers, "content-type": "application/octet-stream" },
    body: readFileSync(resolve(root, "static/media/avatar.webp")),
  });
  const picture: unknown = await sent.json();
  const docs = {
    look: {},
    profile: {
      name: "Robin",
      handle: "robin",
      bio: "Paints boats.",
      banner: picture,
      avatar: picture,
    },
    work: [],
  };
  const saved = await fetch(`${APP}/api/site`, {
    method: "PUT",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify({ docs, revision: 0 }),
  });
  expect(saved.status).toBe(200);
  const live = await fetch(`${APP}/api/site/publish`, {
    method: "POST",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify({ address }),
  });
  const answer: unknown = await live.json();
  expect(answer).toEqual({ url: `${PAGES}/${address}` });
}

async function readRelease() {
  const res = await fetch(`${PAGES}/release.json`);
  const shape = z.object({
    id: z.string(),
    files: z.array(z.string()),
  });
  return shape.parse(await res.json());
}

test(
  "keeps a published page working after a next release",
  async () => {
    const address = `robin-${randomUUID().slice(0, 8)}`;
    let old = { id: "", files: [""] };
    build();
    const migrate = ["cf", "d1", "migrations", "apply", DATABASE];
    const res = spawnSync(
      "bunx",
      [
        "--no-install",
        ...migrate,
        "--local",
        "--dir",
        "src/service/migrations",
      ],
      { cwd: root, encoding: "utf8", env: settings },
    );
    expect(res.status, res.stderr).toBe(0);
    await serve(async () => {
      old = await readRelease();
      expect(old.id).toMatch(/^_app\/\w{8}$/);
      // two first publishers copy the same files.
      await Promise.all([publish(address), publish(`${address}-b`)]);
    });

    build();
    let next = old;
    await serve(async () => {
      const { id, files } = old;
      next = await readRelease();
      expect(next.id).not.toBe(id);
      const page = await fetch(`${PAGES}/${address}`);
      expect(await page.text()).toContain(`/${id}/immutable/`);
      const kinds = {
        js: "javascript",
        css: "text/css",
        woff2: "font",
      };
      expect(files.length).toBeGreaterThan(Object.keys(kinds).length);
      for (const file of files) {
        const kept = await fetch(`${PAGES}/${file}`);
        expect(kept.status, file).toBe(200);
        const type = kept.headers.get("content-type");
        for (const [ending, kind] of Object.entries(kinds)) {
          if (file.endsWith(`.${ending}`)) {
            expect(type).toContain(kind);
          }
        }
      }
      const lost = await fetch(`${PAGES}/${id}/immutable/none.js`);
      expect(lost.status).toBe(404);
    });
    checkUpload(next.id, next.files);
  },
  TEST_TIMEOUT_MS,
);
