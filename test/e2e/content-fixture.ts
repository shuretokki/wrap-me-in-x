import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { cp, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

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

export let directory = "";
const vite = () => join(directory, "node_modules/vite/bin/vite.js");

export function build(env = process.env) {
  const run = spawnSync(process.execPath, [vite(), "build"], {
    cwd: directory,
    env,
    encoding: "utf8",
    timeout: 60_000,
  });
  expect(run.error).toBeUndefined();
  return {
    status: run.status,
    log: `${run.stdout}\n${run.stderr}`,
  };
}

export async function withPreview(
  visit: (url: string) => Promise<void>,
  port = PREVIEW_PORT,
) {
  const server = spawn(
    process.execPath,
    [
      vite(),
      "preview",
      "--host",
      "127.0.0.1",
      "--port",
      String(port),
      "--strictPort",
    ],
    { cwd: directory, stdio: "ignore" },
  );
  try {
    const url = `http://127.0.0.1:${port}/`;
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

export function prepareContent() {
  test.beforeEach(async ({ browserName: _ }, info) => {
    test.skip(
      info.project.name !== "desktop",
      "One production build covers every browser project.",
    );
    info.setTimeout(90_000);
    const root = fileURLToPath(new URL("../../", import.meta.url));
    directory = await mkdtemp(join(tmpdir(), "portfolio-content-"));
    await Promise.all(
      SOURCES.map((path) =>
        cp(join(root, path), join(directory, path), {
          recursive: true,
        }),
      ),
    );
    await symlink(
      join(root, "node_modules"),
      join(directory, "node_modules"),
      "junction",
    );
  });

  test.afterEach(async () => {
    if (directory !== "") {
      await rm(directory, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 200,
      });
      directory = "";
    }
  });
}
