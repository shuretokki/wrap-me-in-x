// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import type { Plugin } from "vite";

/**
 * List every script, style and font of one release in a file.
 *
 * Our server reads this list to keep these files after a next release.
 *
 * @param appDir - Folder that only this release uses.
 * @returns Vite plugin that writes `release.json`.
 */
export function releasePlugin(appDir: string): Plugin {
  return {
    name: "release",
    apply: "build",
    generateBundle: {
      order: "post",
      handler(_, bundle) {
        if (this.environment.name !== "client") {
          return;
        }
        const files = Object.keys(bundle).filter((file) =>
          file.startsWith(`${appDir}/immutable/`),
        );
        this.emitFile({
          type: "asset",
          fileName: "release.json",
          source: JSON.stringify({ id: appDir, files }),
        });
      },
    },
  };
}
