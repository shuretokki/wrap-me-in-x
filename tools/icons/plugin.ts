// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { join } from "node:path";
import { normalizePath } from "vite";
import type { Plugin } from "vite";
import { DEFAULT_ICONS, ICON_SETS } from "../../src/lib/icons/names.ts";
import { LOOK_FILE, readLook } from "../site/load.ts";

const MODULE_ID = "virtual:icons";
const RESOLVED_ID = `\0${MODULE_ID}`;

/**
 * Give pages icons of one set, and our studio every set.
 *
 * @param appRoot - App folder with all sets.
 * @param siteRoot - Site folder with look settings.
 * @param all - Whether to include every set.
 * @returns Vite plugin for resolving these icons.
 */
export function iconPlugin(
  appRoot: string,
  siteRoot: string,
  all: boolean,
): Plugin {
  const look = join(siteRoot, LOOK_FILE);
  return {
    name: "icons",
    resolveId: (id) => (id === MODULE_ID ? RESOLVED_ID : undefined),
    load(id) {
      if (id !== RESOLVED_ID) {
        return undefined;
      }
      this.addWatchFile(look);
      const doc = readLook(siteRoot);
      const chosen = "error" in doc ? undefined : doc.value.icons;
      const sets = all ? ICON_SETS : [chosen ?? DEFAULT_ICONS];
      const imports = sets.map((set) => {
        const file = join(appRoot, `src/lib/icons/${set}.json`);
        return `import ${set} from ${JSON.stringify(normalizePath(file))};`;
      });
      return [
        ...imports,
        `export default { ${sets.join(", ")} };`,
      ].join("\n");
    },
  };
}
