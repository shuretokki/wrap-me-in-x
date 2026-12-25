// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { join, relative } from "node:path";
import { normalizePath } from "vite";
import type { Plugin } from "vite";
import type { buildCalendar } from "./calendar.ts";
import { loadSite, MEDIA_DIR } from "./load.ts";
import { servePictures } from "./media.ts";
import { folderShares } from "./share.ts";

const SITE_MODULE_ID = "virtual:site";
const RESOLVED_SITE_MODULE_ID = `\0${SITE_MODULE_ID}`;

/**
 * Supply folder content and report calendar availability in builds.
 *
 * @param siteRoot - Folder that contains a site's content.
 * @param appRoot - Folder that contains this app.
 * @param calendar - Optional function that reads a calendar.
 * @returns A plugin that loads content and watches it in development.
 */
export function sitePlugin(
  siteRoot: string,
  appRoot: string,
  calendar?: ReturnType<typeof buildCalendar>,
): Plugin {
  let building = false;
  const folderSite = !["studio", "product", "service"].includes(
    process.env["WRAP_APP"] ?? "",
  );
  return {
    name: "site-content",
    configResolved(cfg) {
      building = cfg.command === "build";
    },
    resolveId: (id) =>
      id === SITE_MODULE_ID ? RESOLVED_SITE_MODULE_ID : undefined,
    async load(id) {
      if (id === RESOLVED_SITE_MODULE_ID) {
        const site = loadSite(siteRoot);
        const hasCalendar =
          building && (await calendar?.()) !== undefined;
        const shares =
          building && folderSite
            ? (await folderShares(siteRoot)).pictures
            : {};
        const doc = JSON.stringify({ ...site, hasCalendar, shares });
        return `export default ${doc}`;
      }
      return undefined;
    },
    async generateBundle() {
      if (folderSite && this.environment.name === "client") {
        const { files } = await folderShares(siteRoot);
        for (const [name, source] of files) {
          this.emitFile({
            type: "asset",
            fileName: `media/${name}`,
            source,
          });
        }
      }
    },
    configureServer(server) {
      server.watcher.add(join(siteRoot, "content"));
      if (siteRoot !== appRoot) {
        server.watcher.add(join(siteRoot, MEDIA_DIR));
        server.middlewares.use("/media", servePictures(siteRoot));
      }
    },
    hotUpdate({ file, server }) {
      const path = normalizePath(relative(siteRoot, file));
      const json =
        path.startsWith("content/") && path.endsWith(".json");
      if (json || path.startsWith(`${MEDIA_DIR}/`)) {
        if (this.environment.name === "client") {
          for (const env of Object.values(server.environments)) {
            env.moduleGraph.invalidateAll();
          }
          this.environment.hot.send({
            type: "full-reload",
            path: "*",
          });
        }
        return [];
      }
      return undefined;
    },
  };
}
