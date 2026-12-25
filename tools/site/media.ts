// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { basename, extname, join } from "node:path";
import { writeFile } from "node:fs/promises";
import adapter from "@sveltejs/adapter-static";
import type { Adapter } from "@sveltejs/kit";
import type { Connect } from "vite";
import { z } from "zod";
import { parseJson } from "../../src/boundary/json.ts";
import {
  copyPictures,
  hasPictureFile,
  readPicture,
  readText,
} from "../../src/boundary/site-files.ts";
import {
  pointAdmin,
  removeBuildAdmin,
} from "../../src/boundary/site-output.ts";
import { mediaPathPattern } from "../../src/lib/content/schema.ts";
import { CALENDAR_FILE } from "../../src/lib/content/calendar.ts";
import type { buildCalendar } from "./calendar.ts";
import { MEDIA_DIR } from "./load.ts";

const packageSchema = z.object({
  repository: z.string().regex(/^github:[\w.-]+\/[\w.-]+$/),
});

function prepareAdmin(siteRoot: string, pages: string) {
  const src = readText(join(siteRoot, "package.json")).unwrapOr("");
  const doc = parseJson(src, packageSchema);
  return doc.isOk()
    ? pointAdmin(pages, doc.value.repository.replace("github:", ""))
    : removeBuildAdmin(pages);
}

/**
 * Add external pictures and an optional calendar to a static build.
 *
 * @param appRoot - App directory with default assets.
 * @param siteRoot - Site directory with picture files.
 * @param calendar - Optional function that reads a calendar.
 * @returns Adapter that uses WRAP_BUILD_DIR when configured.
 */
export function siteAdapter(
  appRoot: string,
  siteRoot: string,
  calendar?: ReturnType<typeof buildCalendar>,
): Adapter {
  const out = process.env["WRAP_BUILD_DIR"];
  if (
    siteRoot === appRoot &&
    out === undefined &&
    calendar === undefined
  ) {
    return adapter();
  }
  const pages = out ?? join(appRoot, "build");
  const base = adapter({ pages });
  return {
    ...base,
    async adapt(builder) {
      await base.adapt(builder);
      const graph = await calendar?.();
      if (graph !== undefined) {
        await writeFile(
          join(pages, CALENDAR_FILE),
          JSON.stringify(graph),
        );
      }
      // only a site has content to edit at /admin/.
      const app = process.env["WRAP_APP"];
      if (app === "studio" || app === "product") {
        const removed = removeBuildAdmin(pages);
        if (removed.isErr()) {
          throw new Error(removed.error);
        }
      }
      if (siteRoot !== appRoot) {
        const src = join(siteRoot, MEDIA_DIR);
        const copy = copyPictures(src, join(pages, "media")).andThen(
          () => prepareAdmin(siteRoot, pages),
        );
        if (copy.isErr()) {
          throw new Error(copy.error);
        }
      }
    },
  };
}

/**
 * Accept links to pictures that a build copies after prerendering.
 *
 * @param siteRoot - Site directory with picture files.
 * @returns Handler that throws for every other broken link.
 */
export function allowSitePictures(siteRoot: string) {
  const dir = join(siteRoot, MEDIA_DIR);
  return ({ path, message }: { path: string; message: string }) => {
    const found =
      mediaPathPattern.test(path) &&
      hasPictureFile(dir, basename(path)).unwrapOr(false);
    if (!found) {
      throw new Error(message);
    }
  };
}

/**
 * Serve picture requests under /media.
 *
 * Mount this middleware at /media.
 *
 * @param root - Site directory that contains picture files.
 * @returns Middleware that handles GET and HEAD requests.
 */
export function servePictures(
  root: string,
): Connect.NextHandleFunction {
  const dir = join(root, MEDIA_DIR);
  return (req, res, next) => {
    const path = (req.url ?? "").split("?", 1)[0] ?? "";
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }
    const buf = mediaPathPattern.test(`/media${path}`)
      ? readPicture(dir, basename(path))
      : undefined;
    if (buf === undefined) {
      res.statusCode = 404;
      res.end();
      return;
    }
    const ext = extname(path).slice(1).toLowerCase();
    const fmt = ext === "jpg" ? "jpeg" : ext;
    const type = fmt === "pdf" ? "application/pdf" : `image/${fmt}`;
    res.setHeader("Content-Type", type);
    res.setHeader("Content-Length", buf.byteLength);
    res.end(req.method === "HEAD" ? undefined : buf);
  };
}
