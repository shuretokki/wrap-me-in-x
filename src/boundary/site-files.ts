import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { err, ok, Result } from "neverthrow";
import { picturePathPattern } from "../lib/content/schema.ts";

function missing(err: unknown) {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    err.code === "ENOENT"
  );
}

export const readText = Result.fromThrowable(
  (file: string) => readFileSync(file, "utf8"),
  (err) => (missing(err) ? undefined : String(err)),
);

export const listDirectory = Result.fromThrowable(
  (dir: string) => readdirSync(dir, { withFileTypes: true }),
  (err) => (missing(err) ? undefined : String(err)),
);

/**
 * Check for a regular picture file in a directory.
 *
 * @param dir - Directory that contains picture files.
 * @param name - Picture file name without directory segments.
 * @returns True for a regular file, false for a missing file or
 * symbolic link, or a message if a filesystem check fails.
 */
export const hasPictureFile = Result.fromThrowable(
  (dir: string, name: string) => {
    const file = join(dir, name);
    return (
      lstatSync(dir, { throwIfNoEntry: false })?.isDirectory() ===
        true &&
      lstatSync(file, { throwIfNoEntry: false })?.isFile() ===
        true
    );
  },
  String,
);

/**
 * Read bytes from a regular picture file.
 *
 * @param dir - Directory that contains picture files.
 * @param name - Picture file name without directory segments.
 * @returns Picture bytes, or undefined if a file check fails.
 * @throws Error if a file read fails after its file check.
 */
export function readPicture(dir: string, name: string) {
  const check = hasPictureFile(dir, name);
  return check.isOk() && check.value
    ? readFileSync(join(dir, name))
    : undefined;
}

const copyMedia = Result.fromThrowable(
  (src: string, dst: string) => {
    const dir = listDirectory(src);
    if (dir.isErr() && dir.error !== undefined) {
      return err(dir.error);
    }
    rmSync(dst, { recursive: true, force: true });
    mkdirSync(dst, { recursive: true });
    for (const el of dir.unwrapOr([])) {
      const path = `/media/${el.name}`;
      if (el.isFile() && picturePathPattern.test(path)) {
        copyFileSync(join(src, el.name), join(dst, el.name));
      }
    }
    return ok(undefined);
  },
  String,
);

/**
 * Replace destination contents with supported picture files.
 *
 * @param src - Source directory that contains pictures.
 * @param dst - Destination directory to replace.
 * @returns Empty success or a message if a filesystem step fails.
 */
export function copyPictures(src: string, dst: string) {
  return copyMedia(src, dst).andThen((val) => val);
}

/**
 * List JSON files relative to a directory's parent.
 *
 * @param dir - Directory to search recursively.
 * @returns Sorted paths, an undefined error if a path is missing,
 * or a message if another filesystem error occurs.
 */
export const listJson = Result.fromThrowable(
  (dir: string) => {
    const rows = readdirSync(dir, {
      recursive: true,
      withFileTypes: true,
    });
    return rows
      .filter((el) => {
        return !el.isDirectory() && el.name.endsWith(".json");
      })
      .map((el) => {
        const path = join(el.parentPath, el.name);
        return relative(dirname(dir), path).replaceAll("\\", "/");
      })
      .sort();
  },
  (err) => (missing(err) ? undefined : String(err)),
);
