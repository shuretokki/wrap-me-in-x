// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { readFile, writeFile } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import adapter from "@sveltejs/adapter-static";
import type { Adapter } from "@sveltejs/kit";
import type { Connect } from "vite";
import { z } from "zod";
import { parseJson } from "#boundary/json.ts";
import {
  copyPictures,
  hasPictureFile,
  readPicture,
  readText,
} from "#boundary/site-files.ts";
import { pointAdmin, removeBuildAdmin } from "#boundary/site-output.ts";
import { isCoverPath } from "#boundary/video-cover.ts";
import { CALENDAR_FILE } from "#lib/content/calendar.ts";
import { trainingUsage } from "#lib/content/crawl.ts";
import { mediaPathPattern } from "#lib/content/schema.ts";
import type { buildCalendar } from "./calendar.ts";
import { writeCovers } from "./covers.ts";
import { loadSite, MEDIA_DIR, readProfile } from "./load.ts";
import { writeFolderShares } from "./share.ts";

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

async function writeTrainingHeader(siteRoot: string, pages: string) {
  const profile = readProfile(siteRoot);
  const on = "value" in profile && profile.value.aiTraining;
  const path = join(pages, "_headers");
  const src = await readFile(path, "utf8");
  await writeFile(
    path,
    src.replace(/^\/\*$/m, `/*\n  Content-Usage: ${trainingUsage(on)}`),
  );
}

/**
 * Add site assets after SvelteKit writes static pages.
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
  const app = process.env["WRAP_APP"];
  const folderSite = app !== "studio" && app !== "product";
  if (
    !folderSite &&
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
      if (!folderSite) {
        const removed = removeBuildAdmin(pages);
        if (removed.isErr()) {
          throw new Error(removed.error);
        }
      } else {
        await writeTrainingHeader(siteRoot, pages);
      }
      if (app !== "product") {
        const site = loadSite(siteRoot);
        if (!("error" in site)) {
          await writeCovers(pages, site.site.work);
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
      if (folderSite) {
        await writeFolderShares(siteRoot, pages);
      }
    },
  };
}

/**
 * Allow prerendering to reference pictures and covers added later.
 *
 * @param siteRoot - Site directory with picture files.
 * @returns Handler that accepts valid cover paths before downloads run
 * and throws for other unresolved paths.
 */
export function allowSitePictures(siteRoot: string) {
  const dir = join(siteRoot, MEDIA_DIR);
  return ({ path, message }: { path: string; message: string }) => {
    const found =
      mediaPathPattern.test(path) &&
      hasPictureFile(dir, basename(path)).unwrapOr(false);
    if (!found && !isCoverPath(path)) {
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
