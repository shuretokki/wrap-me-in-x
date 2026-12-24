import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const ORIGIN = "http://127.0.0.1:4177";
const START_LIMIT_MS = 30_000;
const SETTLE_MS = 1000;
// a local server sends none of our headers. test/unit/headers.test.ts
// covers those.
const RULES = [
  "a11y",
  "core/canonical",
  "core/charset",
  "core/favicon",
  "core/h1",
  "core/og-tags",
  "core/robots-meta",
  "core/twitter-cards",
  "crawl/robots-txt",
  "crawl/sitemap-exists",
  "crawl/sitemap-valid",
  "eeat/privacy-policy",
  "legal/privacy-policy",
  "links/broken-links",
  "links/dead-end-pages",
  "security/mixed-content",
];

function run(command, args, env = {}) {
  return new Promise((done, fail) => {
    const child = spawn(command, args, {
      stdio: "inherit",
      env: { ...process.env, ...env },
    });
    child.once("error", fail);
    child.once("close", done);
  });
}

const vite = ["node_modules/vite/bin/vite.js"];
const built = await run(process.execPath, [...vite, "build"], {
  WRAP_SITE_ORIGIN: ORIGIN,
});
if (built !== 0) {
  process.exit(built);
}
const { hostname, port } = new URL(ORIGIN);
const server = spawn(
  process.execPath,
  [
    ...vite,
    "preview",
    "--host",
    hostname,
    "--port",
    port,
    "--strictPort",
  ],
  { stdio: "ignore" },
);
let stopped = false;
server.once("exit", () => {
  stopped = true;
});
try {
  const end = performance.now() + START_LIMIT_MS;
  // another program can hold this port, and must not be scanned.
  while (stopped || !(await fetch(ORIGIN).catch(() => undefined))?.ok) {
    if (stopped || performance.now() > end) {
      throw new Error("Our local preview did not start.");
    }
    await delay(200);
  }
  await delay(SETTLE_MS);
  if (stopped) {
    throw new Error(`Free port ${port} first.`);
  }
  process.exitCode = await run(
    process.argv[2] ?? "squirrel",
    [
      "audit",
      ORIGIN,
      "--offline",
      "--no-publish",
      "-y",
      "--rule-include",
      RULES.join(","),
      "--fail-on",
      "errors>0,warnings>0",
    ],
    { NO_TELEMETRY: "1", DO_NOT_TRACK: "1", SQUIRREL_NO_UPDATE: "1" },
  );
} finally {
  server.kill();
}
