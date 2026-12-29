// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  checkBuildDestination,
  installBuild,
  makeWorkspace,
  removeWorkspace,
} from "#boundary/site-output.ts";
import type { SiteProblem } from "#tools/site/load.ts";
import { validateSite } from "#tools/site/validate.ts";
import { parseArgs } from "./args.ts";
import type { CliRequest } from "./args.ts";
import { runHosted } from "./hosted.ts";
import { createStarterSite } from "./new.ts";

const appRoot = resolve(import.meta.dirname, "../..");

interface Report {
  code: number;
  help?: string;
  message?: string;
  path?: string;
  problems?: Array<SiteProblem>;
  url?: string;
  docs?: unknown;
  revision?: number;
}

async function runDev(dir: string): Promise<Report> {
  const { createServer, createLogger } = await import("vite");
  const hash = createHash("sha256").update(dir).digest("hex");
  process.chdir(appRoot);
  process.env["WRAP_SITE_DIR"] = dir;
  process.env["WRAP_WORK_DIR"] = join(
    appRoot,
    ".svelte-kit",
    `dev-${hash}`,
  );
  const log = createLogger("info", { allowClearScreen: false });
  log.info = (msg) => {
    process.stderr.write(`${msg}
`);
  };
  const server = await createServer({
    root: appRoot,
    customLogger: log,
  });
  try {
    await server.listen();
    const url = server.resolvedUrls?.local[0];
    if (url === undefined) {
      throw new Error("Vite did not report a local preview URL");
    }
    return { code: 0, url };
  } catch (error) {
    await server.close();
    throw error;
  }
}

function runScript(
  name: string,
  args: Array<string>,
  env: Record<string, string> = {},
) {
  return new Promise<void>((done, fail) => {
    const child = spawn(process.execPath, args, {
      cwd: appRoot,
      stdio: ["inherit", process.stderr, process.stderr],
      env: { ...process.env, ...env },
    });
    const stop = () => {
      child.kill();
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
    child.once("error", fail);
    child.once("close", (code, sig) => {
      process.off("SIGINT", stop);
      process.off("SIGTERM", stop);
      if (code === 0) {
        done();
      } else {
        const msg = `${name} exited with ${sig ?? code}`;
        fail(new Error(msg));
      }
    });
  });
}

function buildVite(
  dir: string,
  work: { cache: string; output: string },
  origin: string | undefined,
) {
  const pkg = import.meta.resolve("vite/package.json");
  const file = fileURLToPath(new URL("bin/vite.js", pkg));
  return runScript("Vite build", [file, "build"], {
    WRAP_APP: "site",
    WRAP_SITE_DIR: dir,
    WRAP_WORK_DIR: work.cache,
    WRAP_BUILD_DIR: work.output,
    // an address left in a shell must not reach this site.
    WRAP_SITE_ORIGIN: origin ?? "",
  });
}

async function publishSite(
  dir: string,
  options: CliRequest["options"],
): Promise<Report> {
  const doc = await buildSite(dir, options);
  if (doc.code !== 0) {
    return doc;
  }
  const { origin = "", preview, dryRun } = options;
  const target =
    preview === undefined
      ? ["--origin", origin, ...(dryRun === true ? ["--dry-run"] : [])]
      : ["--preview", preview];
  const file = join(appRoot, "tools/publish.mjs");
  await runScript("Publishing", [file, dir, ...target]);
  return doc;
}

async function execute(
  request: CliRequest,
  json: boolean,
): Promise<Report> {
  if (!("dir" in request)) {
    return runHosted(request);
  }
  const { command, options } = request;
  const dir = resolve(request.dir);
  if (command === "new") {
    const ask =
      process.stdin.isTTY === true && options.yes !== true && !json;
    const req = { app: appRoot, dir, options, interactive: ask };
    const res = await createStarterSite(req);
    return res.isOk() ? res.value : { code: 1, message: res.error };
  }
  if (command === "dev" || command === "studio") {
    process.env["WRAP_APP"] = command;
    return runDev(dir);
  }
  const problems = validateSite(dir, appRoot);
  if (problems.length > 0) {
    return { code: 3, problems };
  }
  if (command === "validate") {
    return { code: 0, path: dir };
  }
  return command === "publish"
    ? publishSite(dir, options)
    : buildSite(dir, options);
}

async function buildSite(
  dir: string,
  options: CliRequest["options"],
): Promise<Report> {
  const { out } = options;
  const dst = out === undefined ? join(dir, "build") : resolve(out);
  const check = checkBuildDestination(dst);
  if (check.isErr()) {
    return { code: 1, message: check.error };
  }
  const cache = makeWorkspace(join(appRoot, ".svelte-kit"));
  try {
    const stage = makeWorkspace(dirname(dst));
    let installed = false;
    try {
      const work = { cache, output: join(stage, "build") };
      await buildVite(dir, work, options.origin);
      const move = installBuild(stage, dst);
      installed = move.isOk();
      return move.isOk()
        ? { code: 0, path: dst }
        : { code: 1, message: move.error };
    } finally {
      removeWorkspace(stage, installed);
    }
  } finally {
    removeWorkspace(cache);
  }
}

function report(command: string, json: boolean, doc: Report) {
  const { code, ...details } = doc;
  process.exitCode = code;
  if (json) {
    const res = { ok: code === 0, command, ...details };
    process.stdout.write(`${JSON.stringify(res)}\n`);
  }
  const io = json || code !== 0 ? process.stderr : process.stdout;
  if (details.help !== undefined) {
    const help = json ? process.stderr : process.stdout;
    help.write(details.help);
  }
  if (details.message !== undefined) {
    io.write(`${details.message}\n`);
  }
  if (details.path !== undefined) {
    io.write(`${command}: ${details.path}\n`);
  }
  if (details.url !== undefined) {
    io.write(`${command}: ${details.url}\n`);
  }
  if (!json && details.docs !== undefined) {
    io.write(`${JSON.stringify(details.docs, null, 2)}\n`);
  }
  for (const { file, field, message } of details.problems ?? []) {
    if (code === 2) {
      io.write(`${message}\n`);
    } else {
      const label = field === "" ? file : `${file} (${field})`;
      io.write(`${label}: ${message}\n`);
    }
  }
}

const args = process.argv.slice(2);
const parsed = parseArgs(args);
const command =
  parsed.request?.command ??
  args.find((arg) => !arg.startsWith("-")) ??
  "";
if (parsed.request === undefined) {
  const doc =
    parsed.help !== undefined
      ? { code: parsed.code, help: parsed.help }
      : {
          code: 2,
          message: parsed.message ?? "Invalid arguments",
        };
  report(command, parsed.json, doc);
} else {
  try {
    const doc = await execute(parsed.request, parsed.json);
    report(command, parsed.json, doc);
  } catch (error) {
    const doc = { code: 1, message: String(error) };
    report(command, parsed.json, doc);
  }
}
