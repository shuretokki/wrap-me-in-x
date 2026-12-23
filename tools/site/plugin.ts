// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { join, relative } from "node:path";
import { normalizePath } from "vite";
import type { Plugin } from "vite";
import { loadSite, MEDIA_DIR } from "./load.ts";
import { servePictures } from "./media.ts";

const SITE_MODULE_ID = "virtual:site";
const RESOLVED_SITE_MODULE_ID = `\0${SITE_MODULE_ID}`;

export function sitePlugin(
  siteRoot: string,
  appRoot: string,
): Plugin {
  return {
    name: "site-content",
    resolveId: (id) =>
      id === SITE_MODULE_ID ? RESOLVED_SITE_MODULE_ID : undefined,
    load(id) {
      if (id === RESOLVED_SITE_MODULE_ID) {
        const doc = JSON.stringify(loadSite(siteRoot));
        return `export default ${doc}`;
      }
      return undefined;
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
