// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { run } from "#tools/local-service.mjs";

const ASSETS = ".cloudflare/output/v1/workers/default/assets";
const TYPES = new Map([
  [".css", "text/css"],
  [".js", "text/javascript"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".webp", "image/webp"],
  [".woff", "font/woff"],
  [".woff2", "font/woff2"],
]);

/**
 * Upload files of one build to a bucket, before this build goes live.
 *
 * Publishing copies these files too. A free Cloudflare plan stops it
 * after 50 of them, and it skips copying once it finds our marker.
 *
 * @param {string} bucket - Name of a bucket for published pages.
 * @param {Array<string>} where - Wrangler flags that pick a bucket.
 * @returns {Promise<number>} Exit code. No marker exists after a
 * failure.
 * @throws {Error} When a file has a type that we do not know.
 */
async function upload(bucket, where) {
  const { id, files } = JSON.parse(
    await readFile(join(ASSETS, "release.json"), "utf8"),
  );
  const groups = Object.groupBy(files, (file) => {
    const type = TYPES.get(extname(file));
    if (type === undefined) {
      throw new Error(`Add a type for ${file} to our upload tool.`);
    }
    return type;
  });
  const dir = await mkdtemp(join(tmpdir(), "release-"));
  const list = join(dir, "list.json");
  const marker = join(dir, "marker");
  const put = async (entries, type) => {
    await writeFile(list, JSON.stringify(entries));
    return run(process.execPath, [
      "node_modules/wrangler/bin/wrangler.js",
      "r2",
      "bulk",
      "put",
      bucket,
      "--filename",
      list,
      "--content-type",
      type,
      ...where,
    ]);
  };
  try {
    for (const [type, paths] of Object.entries(groups)) {
      const code = await put(
        paths.map((key) => ({ key, file: resolve(ASSETS, key) })),
        type,
      );
      if (code !== 0) {
        return code;
      }
    }
    await writeFile(marker, "");
    // this comes last, because it says that every file is here.
    return await put(
      [{ key: `releases/${id}`, file: marker }],
      "text/plain",
    );
  } finally {
    await rm(dir, { recursive: true });
  }
}

const [bucket, ...where] = process.argv.slice(2);
if (bucket === undefined) {
  throw new Error("Name a bucket.");
}
process.exitCode = await upload(
  bucket,
  where.length === 0 ? ["--remote"] : where,
);
