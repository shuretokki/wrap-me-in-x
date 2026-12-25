import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const START_LIMIT_MS = 30_000;
const ANSWER_LIMIT_MS = 5000;

/**
 * Run one command and show what it prints.
 *
 * @param {string} command - Program to start.
 * @param {Array<string>} args - Its arguments.
 * @param {Record<string, string>} env - Variables on top of ours.
 * @returns {Promise<number>} Exit code, or 1 after a signal.
 */
export function run(command, args, env = {}) {
  return new Promise((done, fail) => {
    const child = spawn(command, args, {
      stdio: "inherit",
      env: { ...process.env, ...env },
    });
    child.once("error", fail);
    child.once("close", (code) => done(code ?? 1));
  });
}

/**
 * Keep a local preview running while something checks it.
 *
 * @param {string} origin - Address with a port that must be free.
 * @param {{ page?: string, args?: Array<string>, env?: Record<string, string> }} options -
 * Page that answers once a preview is ready, and extra arguments and
 * variables for Vite.
 * @param {() => Promise<number>} check - Work that needs a
 * running preview.
 * @returns {Promise<number>} Exit code of that work.
 * @throws {Error} When a port is taken or a preview does not start.
 */
export async function withPreview(origin, options, check) {
  const { page = "/", args = [], env = {} } = options;
  const { hostname, port } = new URL(origin);
  const ask = () =>
    fetch(new URL(page, origin), {
      signal: AbortSignal.timeout(ANSWER_LIMIT_MS),
    }).catch(() => {});
  // another program can hold this port, and must not be checked.
  if ((await ask()) !== undefined) {
    throw new Error(`Free port ${port} first.`);
  }
  const server = spawn(
    process.execPath,
    [
      "node_modules/vite/bin/vite.js",
      "preview",
      ...args,
      "--host",
      hostname,
      "--port",
      port,
      "--strictPort",
    ],
    { stdio: "ignore", env: { ...process.env, ...env } },
  );
  let stopped = false;
  server.once("exit", () => {
    stopped = true;
  });
  try {
    const end = performance.now() + START_LIMIT_MS;
    while (!(await ask())?.ok) {
      if (stopped || performance.now() > end) {
        throw new Error("Our local preview did not start.");
      }
      await delay(200);
    }
    return await check();
  } finally {
    server.kill();
  }
}
