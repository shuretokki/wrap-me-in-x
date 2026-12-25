import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { err, ok, Result } from "neverthrow";
import type { Look, Profile, WorkFile } from "../lib/content/schema.ts";

type StarterFiles = Record<string, Look | Profile | WorkFile>;

const RENAME_TRIES = 10;
const RENAME_WAIT_MS = 20;
const LOCKED = /^Error: (?:EPERM|EACCES|EBUSY)\b/;
const clock = new Int32Array(new SharedArrayBuffer(4));
const rename = Result.fromThrowable(renameSync, String);

function move(src: string, dst: string) {
  let res = rename(src, dst);
  // antivirus locks new folders on Windows, see https://www.npmjs.com/package/graceful-fs
  for (let n = 1; n < RENAME_TRIES; n++) {
    if (res.isOk() || !LOCKED.test(res.error)) {
      return res;
    }
    Atomics.wait(clock, 0, 0, n * RENAME_WAIT_MS);
    res = rename(src, dst);
  }
  return res;
}

export function makeWorkspace(parent = tmpdir()) {
  mkdirSync(parent, { recursive: true });
  return mkdtempSync(join(parent, ".wrap-site-"));
}

/**
 * Remove a workspace unless a failed build left a backup.
 *
 * @param dir - Directory created by makeWorkspace.
 * @param installed - Whether a new build reached its destination.
 */
export function removeWorkspace(dir: string, installed = false) {
  const old = join(dir, "previous");
  const stat = lstatSync(old, { throwIfNoEntry: false });
  if (installed || stat === undefined) {
    rmSync(dir, { recursive: true, force: true });
  }
}

const stageStarter = Result.fromThrowable(
  (dir: string, files: StarterFiles, pictures: Map<string, string>) => {
    const stage = makeWorkspace(dirname(dir));
    try {
      for (const [name, doc] of Object.entries(files)) {
        const path = join(stage, name);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, `${JSON.stringify(doc, null, 2)}\n`);
      }
      for (const [name, src] of pictures) {
        const path = join(stage, name);
        mkdirSync(dirname(path), { recursive: true });
        copyFileSync(src, path);
      }
      const dst = lstatSync(dir, { throwIfNoEntry: false });
      if (dst !== undefined) {
        if (!dst.isDirectory() || readdirSync(dir).length !== 0) {
          return err(`Site folder must be empty: ${dir}`);
        }
        rmdirSync(dir);
      }
      return move(stage, dir);
    } finally {
      removeWorkspace(stage);
    }
  },
  String,
);

/**
 * Install starter files into a new or empty directory.
 *
 * @param dir - Site directory to initialize.
 * @param files - JSON content by path relative to dir.
 * @param pictures - Source picture paths by path relative to dir.
 * @returns Empty success or a message if initialization fails.
 */
export function writeStarter(
  dir: string,
  files: StarterFiles,
  pictures: Map<string, string>,
) {
  return stageStarter(dir, files, pictures).andThen((val) => val);
}

const inspect = Result.fromThrowable((dir: string) => {
  const dst = lstatSync(dir, { throwIfNoEntry: false });
  if (dst === undefined) {
    return { exists: false, safe: true };
  }
  if (!dst.isDirectory()) {
    return { exists: true, safe: false };
  }
  const marker = join(dir, "_app/version.json");
  const build = lstatSync(marker, { throwIfNoEntry: false });
  const safe =
    readdirSync(dir).length === 0 || build?.isFile() === true;
  return { exists: true, safe };
}, String);

/**
 * Check whether a destination can hold a static build.
 *
 * @param dir - Destination for generated files.
 * @returns True for a safe existing destination, false for a
 * missing destination, or an error message if a check fails.
 */
export function checkBuildDestination(dir: string) {
  return inspect(dir).andThen(({ exists, safe }) =>
    safe
      ? ok(exists)
      : err(`Output must be empty or a site build: ${dir}`),
  );
}

/**
 * Point a built editor at a site's own repository.
 *
 * @param dir - Directory that contains generated files.
 * @param repo - GitHub repository as owner/name.
 * @returns Empty success or a message if its config is unusable.
 */
export const pointAdmin = Result.fromThrowable(
  (dir: string, repo: string) => {
    const file = join(dir, "admin/config.yml");
    const src = readFileSync(file, "utf8");
    writeFileSync(
      file,
      src.replace(/^ {2}repo: .*$/m, `  repo: ${repo}`),
    );
  },
  String,
);

/**
 * Remove admin assets from a completed build.
 *
 * @param dir - Directory that contains generated files.
 * @returns Empty success if admin assets are absent or removed,
 * or a message if removal fails.
 */
export const removeBuildAdmin = Result.fromThrowable(
  (dir: string) =>
    rmSync(join(dir, "admin"), {
      recursive: true,
      force: true,
    }),
  String,
);

/**
 * Keep a backup until a completed build replaces its destination.
 *
 * @param stage - Workspace containing a completed build folder.
 * @param dir - Destination for generated files.
 * @returns Empty success or a message if installation fails.
 */
export function installBuild(stage: string, dir: string) {
  const src = join(stage, "build");
  const old = join(stage, "previous");
  return checkBuildDestination(dir).andThen((exists) => {
    if (!exists) {
      return move(src, dir);
    }
    return move(dir, old).andThen(() =>
      move(src, dir).orElse((msg) =>
        move(old, dir).isOk()
          ? err(msg)
          : err(`${msg}. Previous build saved at ${old}`),
      ),
    );
  });
}
