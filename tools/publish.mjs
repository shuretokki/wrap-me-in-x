import { spawnSync } from "node:child_process";
import {
  constants,
  copyFile,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const [siteDir = "", option, value = "", flag] = process.argv.slice(2);
const SITE_ROOT = resolve(siteDir);
const BUILD_DIR = join(SITE_ROOT, "build");
const WRANGLER_CLI = fileURLToPath(
  new URL(
    "bin/wrangler.js",
    import.meta.resolve("wrangler/package.json"),
  ),
);
const RELEASE_MANIFEST = "release.json";
const HEADERS_FILE = "_headers";
const IMMUTABLE_ASSET_PREFIX = "_app/immutable/";
const REQUEST_TIMEOUT_MS = 10_000;
const POLL_INTERVAL_MS = 2000;
const PROPAGATION_TIMEOUT_MS = 300_000;
const LIVE_READY_MS = 45_000;
const LIVE_SMOKE_MS = 20_000;

function wrangler(args, log) {
  const config = join(SITE_ROOT, "wrangler.jsonc");
  const proc = spawnSync(
    process.execPath,
    [WRANGLER_CLI, ...args, "--config", config],
    {
      cwd: SITE_ROOT,
      env: { ...process.env, WRANGLER_OUTPUT_FILE_PATH: log },
      stdio: "inherit",
    },
  );
  if (proc.error) {
    throw proc.error;
  }
  if (proc.status !== 0) {
    throw new Error(
      `wrangler ${args.slice(0, 2).join(" ")} failed (${proc.signal ?? proc.status}).`,
    );
  }
}

function comparePaths(a, b) {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}

function releasePaths(value) {
  if (!Array.isArray(value)) {
    throw new Error("Expected an array in release.json.");
  }

  const seen = new Set();
  for (const path of value) {
    if (
      typeof path !== "string" ||
      /[\\:<>"|?*\p{Cc}]/u.test(path) ||
      path
        .split("/")
        .some(
          (part) =>
            !part ||
            /[ .]$/u.test(part) ||
            /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/iu.test(
              part,
            ),
        )
    ) {
      throw new Error(`Invalid release path ${JSON.stringify(path)}.`);
    }

    const key = path.normalize("NFC").toLowerCase();
    if (
      key === RELEASE_MANIFEST ||
      key === HEADERS_FILE ||
      seen.has(key)
    ) {
      throw new Error(
        `Duplicate or reserved release path ${JSON.stringify(path)}.`,
      );
    }
    seen.add(key);
  }

  if (!value.includes("index.html")) {
    throw new Error("Release manifest is missing index.html.");
  }
  return value.toSorted(comparePaths);
}

function request(origin, path, timeout = REQUEST_TIMEOUT_MS) {
  const name =
    path === "index.html"
      ? ""
      : path.replace(/\/index\.html$/u, "/").replace(/\.html$/u, "");
  const url = new URL(
    `/${name.split("/").map(encodeURIComponent).join("/")}`,
    origin,
  );
  url.searchParams.set("publish-check", String(Date.now()));
  return fetch(url, {
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.timeout(timeout),
  });
}

async function missing(origin, paths, timeout) {
  const gone = await Promise.all(
    paths.map(async (path) => {
      const res = await request(origin, path, timeout).catch(
        () => undefined,
      );
      await res?.body?.cancel().catch(() => undefined);
      return res?.status === 200 ? null : path;
    }),
  );
  return gone.filter((path) => path !== null);
}

async function waitForFiles(origin, paths, stableFor, stage) {
  const end = performance.now() + PROPAGATION_TIMEOUT_MS;
  let since;
  let misses = [];
  while (performance.now() < end) {
    const left = Math.max(1, Math.floor(end - performance.now())); // ms
    misses = await missing(
      origin,
      paths,
      Math.min(left, REQUEST_TIMEOUT_MS),
    );
    const now = performance.now();
    if (misses.length === 0) {
      since ??= now;
      if (now <= end && now - since >= stableFor) {
        return;
      }
    } else {
      since = undefined;
    }
    await delay(Math.max(0, Math.min(POLL_INTERVAL_MS, end - now)));
  }
  const msg = misses.length ? ` Missing: ${misses.join(", ")}.` : "";
  throw new Error(
    `${stage} did not become ready within five minutes.${msg}`,
  );
}

async function stageFile(dir, path, src) {
  const dst = resolve(dir, path);
  if (relative(dir, dst) !== path.split("/").join(sep)) {
    throw new Error(
      `Release path escapes staging directory: ${JSON.stringify(path)}.`,
    );
  }
  await mkdir(dirname(dst), { recursive: true });
  if (typeof src !== "string") {
    const res = await request(src, path);
    if (res.status !== 200) {
      await res.body?.cancel();
      throw new Error(
        `Cannot copy ${path} from live site (HTTP ${res.status}).`,
      );
    }
    await writeFile(dst, new Uint8Array(await res.arrayBuffer()), {
      flag: "wx",
    });
  } else {
    await copyFile(join(src, path), dst, constants.COPYFILE_EXCL);
  }
}

async function upload(dir, log, extra = []) {
  wrangler(["versions", "upload", "--assets", dir, ...extra], log);
  const entry = (await readFile(log, "utf8"))
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line))
    .find((row) => row.type === "version-upload");
  if (
    !/^[a-f0-9-]{36}$/iu.test(entry?.version_id ?? "") ||
    typeof entry?.preview_url !== "string" ||
    !entry.preview_url.startsWith("https://")
  ) {
    throw new Error(
      "Wrangler did not report a version ID and HTTPS preview URL.",
    );
  }
  return entry;
}

async function readHomeAssetPaths(origin) {
  const res = await request(origin, "index.html");
  if (res.status !== 200) {
    await res.body?.cancel();
    return [];
  }
  const html = await res.text();
  return [
    ...new Set(
      Array.from(
        html.matchAll(
          /(?:^|[\s"'`(=])(?:\.?\/)?(_app\/immutable\/[\w.%~/-]+)/gu,
        ),
        ([, path]) => decodeURIComponent(path),
      ),
    ),
  ];
}

async function smokeTest(origin) {
  const end = performance.now() + LIVE_SMOKE_MS;
  const failed = new Set();
  do {
    const paths = await readHomeAssetPaths(origin).catch(() => []);
    if (!paths.length) {
      failed.add("/ (missing page or hashed assets)");
    }
    for (const path of await missing(
      origin,
      paths,
      REQUEST_TIMEOUT_MS,
    )) {
      failed.add(path);
    }
    const left = end - performance.now(); // ms
    if (left <= 0) {
      break;
    }
    await delay(Math.min(POLL_INTERVAL_MS, left));
  } while (performance.now() < end);

  if (failed.size) {
    throw new Error(
      `New version is live. Smoke test found misses: ${[...failed].sort(comparePaths).join(", ")}.`,
    );
  }
}

async function warnAboutMissingPage(origin) {
  const ours = await readFile(join(BUILD_DIR, "404.html"), "utf8");
  const res = await request(origin, `missing-${Date.now()}`);
  const shown = await res.text();
  if (res.status !== 404 || shown !== ours) {
    throw new Error(
      'Visitors do not see your own page at wrong addresses. Add "not_found_handling": "404-page" to "assets" in wrangler.jsonc.',
    );
  }
}

async function publish() {
  const origin = new URL(value);
  const files = await readdir(BUILD_DIR, {
    recursive: true,
    withFileTypes: true,
  });
  const paths = releasePaths(
    files
      .filter((file) => file.isFile())
      .map((file) =>
        relative(BUILD_DIR, join(file.parentPath, file.name))
          .split(sep)
          .join("/"),
      )
      .filter(
        (path) => path !== HEADERS_FILE && path !== RELEASE_MANIFEST,
      ),
  );
  await writeFile(
    join(BUILD_DIR, RELEASE_MANIFEST),
    `${JSON.stringify(paths, null, 2)}\n`,
  );

  const live = await request(origin, RELEASE_MANIFEST);
  if (live.status !== 200 && live.status !== 404) {
    await live.body?.cancel();
    throw new Error(
      `Cannot read live release.json (HTTP ${live.status}).`,
    );
  }
  const old =
    live.status === 200 ? releasePaths(await live.json()) : [];
  if (live.status === 404) {
    await live.body?.cancel();
  }
  const built = new Set(paths);
  const prior = new Set(old);
  const hashedPaths = paths.filter((path) =>
    path.startsWith(IMMUTABLE_ASSET_PREFIX),
  );
  const added = hashedPaths.filter((path) => !prior.has(path));
  const carried = old.filter(
    (path) =>
      path.startsWith(IMMUTABLE_ASSET_PREFIX) && !built.has(path),
  );

  if (flag === "--dry-run") {
    process.stdout.write(
      `${JSON.stringify(
        {
          first: old.length
            ? [...old, ...added, HEADERS_FILE, RELEASE_MANIFEST].sort(
                comparePaths,
              )
            : null,
          second: [
            ...paths,
            ...carried,
            HEADERS_FILE,
            RELEASE_MANIFEST,
          ].sort(comparePaths),
        },
        null,
        2,
      )}\n`,
    );
    return;
  }

  const dir = await mkdtemp(join(tmpdir(), "portfolio-publish-"));
  try {
    const first = join(dir, "first");
    const second = join(dir, "second");
    const log = join(dir, "deploy.ndjson");
    for (const path of [...paths, HEADERS_FILE, RELEASE_MANIFEST]) {
      await stageFile(second, path, BUILD_DIR);
    }

    if (old.length) {
      for (const path of old) {
        await stageFile(first, path, origin);
      }
      for (const path of [...added, HEADERS_FILE]) {
        await stageFile(first, path, BUILD_DIR);
      }
      await writeFile(
        join(first, RELEASE_MANIFEST),
        `${JSON.stringify(old, null, 2)}\n`,
        { flag: "wx" },
      );
      for (const path of carried) {
        await stageFile(second, path, first);
      }

      const v1 = await upload(first, join(dir, "first.ndjson"));
      wrangler(
        ["versions", "deploy", `${v1.version_id}@100`, "--yes"],
        log,
      );
      await waitForFiles(
        origin,
        hashedPaths,
        LIVE_READY_MS,
        "Live asset propagation",
      );
    }

    const v2 = await upload(second, join(dir, "second.ndjson"));
    await waitForFiles(
      new URL(v2.preview_url),
      [...paths, ...carried, RELEASE_MANIFEST],
      0,
      "Release preview",
    );
    wrangler(
      ["versions", "deploy", `${v2.version_id}@100`, "--yes"],
      log,
    );
    await smokeTest(origin);
    const now = await request(origin, RELEASE_MANIFEST);
    const shown = now.status === 200 ? await now.json() : [];
    if (JSON.stringify(shown) !== JSON.stringify(paths)) {
      throw new Error(
        `Version ${v2.version_id} is live, and ${origin.origin} shows another release. Check --origin and wrangler.jsonc.`,
      );
    }
    // this site is live already, and only deserves a hint here.
    await warnAboutMissingPage(origin).catch(
      (/** @type {unknown} */ error) => {
        process.stderr.write(`${String(error)}\n`);
      },
    );
    process.stdout.write(
      `Published version ${v2.version_id}. Live smoke test passed.\n`,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/**
 * Upload a build to its own link and leave live traffic alone.
 *
 * @param {string} name - Name that starts this link.
 */
async function preview(name) {
  const dir = await mkdtemp(join(tmpdir(), "portfolio-preview-"));
  try {
    const log = join(dir, "upload.ndjson");
    const entry = await upload(BUILD_DIR, log, [
      "--preview-alias",
      name,
    ]);
    if (typeof entry.preview_alias_url !== "string") {
      throw new Error("Wrangler did not report a preview link.");
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

try {
  if (option === "--preview") {
    await preview(value);
  } else {
    await publish();
  }
} catch (error) {
  const msg =
    (typeof error === "object" || typeof error === "function") &&
    error !== null &&
    Error.prototype.isPrototypeOf.call(Error.prototype, error) &&
    "message" in error
      ? error.message
      : String(error);
  process.stderr.write(`${msg}\n`);
  process.exitCode = 1;
}
