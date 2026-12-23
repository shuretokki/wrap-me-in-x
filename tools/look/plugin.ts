// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { join } from "node:path";
import { Result } from "neverthrow";
import type { Plugin } from "vite";
import { readText } from "../../src/boundary/site-files.ts";
import { LOOK_FILE, readLook } from "../site/load.ts";
import { lookStyles } from "./css.ts";

const MODULE_ID = "virtual:look.css";

const write = Result.fromThrowable(lookStyles, (error) =>
  String(error).replace(/^Error: /, ""),
);

/**
 * Serve one site's look settings as a stylesheet.
 *
 * Import this stylesheet after our default styles.
 *
 * @param root - App folder with default styles.
 * @param siteRoot - Site folder with look settings.
 * @returns Vite plugin for resolving this stylesheet.
 */
export function lookPlugin(
  root: string,
  siteRoot: string,
): Plugin {
  const look = join(siteRoot, LOOK_FILE);
  const theme = join(root, "src/styles/theme.css");
  // a path beside real styles lets font imports resolve.
  const file = join(root, "src/styles/look.css").replaceAll(
    "\\",
    "/",
  );
  return {
    name: "look",
    enforce: "pre",
    resolveId: (id) => (id === MODULE_ID ? file : undefined),
    load(id) {
      if (id !== file) {
        return undefined;
      }
      this.addWatchFile(look);
      this.addWatchFile(theme);
      const doc = readLook(siteRoot);
      if ("error" in doc) {
        this.error(doc.error);
      }
      const src = readText(theme);
      if (src.isErr()) {
        this.error(src.error ?? `Missing ${theme}`);
      }
      const css = write(doc.value, src.value);
      return css.isOk()
        ? css.value
        : this.error(`Invalid /${LOOK_FILE}: ${css.error}`);
    },
  };
}
