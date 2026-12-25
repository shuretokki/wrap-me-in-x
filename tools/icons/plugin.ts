// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { join } from "node:path";
import { normalizePath } from "vite";
import type { Plugin } from "vite";
import { DEFAULT_ICONS } from "#lib/icons/names.ts";
import type { IconSet } from "#lib/icons/names.ts";
import { LOOK_FILE, readLook } from "#tools/site/load.ts";

const MODULE_ID = "virtual:icons";
const RESOLVED_ID = `\0${MODULE_ID}`;

/**
 * Give pages their icons.
 *
 * @param appRoot - App folder with all sets.
 * @param siteRoot - Site folder with look settings.
 * @param sets - Sets to include. Without them, a site owner decides.
 * @returns Vite plugin for resolving these icons.
 */
export function iconPlugin(
  appRoot: string,
  siteRoot: string,
  sets?: ReadonlyArray<IconSet>,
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
      const held = sets ?? [chosen ?? DEFAULT_ICONS];
      const imports = held.map((set) => {
        const file = join(appRoot, `src/lib/icons/${set}.json`);
        return `import ${set} from ${JSON.stringify(normalizePath(file))};`;
      });
      return [
        ...imports,
        `export default { ${held.join(", ")} };`,
      ].join("\n");
    },
  };
}
