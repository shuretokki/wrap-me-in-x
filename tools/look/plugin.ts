// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Result } from "neverthrow";
import type { Plugin } from "vite";
import { parseJson } from "../../src/boundary/json.ts";
import { lookSchema } from "../../src/lib/content/schema.ts";
import { lookStyles } from "./css.ts";

const LOOK_PATH = "content/look.json";
const MODULE_ID = "virtual:look.css";

const write = Result.fromThrowable(lookStyles, (error) =>
  String(error).replace(/^Error: /, ""),
);

/**
 * Serve one site's look settings as a stylesheet.
 *
 * Import it after our default styles.
 *
 * @param root - Project folder.
 * @returns Vite plugin.
 */
export function lookPlugin(root: string): Plugin {
  const look = join(root, LOOK_PATH);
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
      const doc = parseJson(
        readFileSync(look, "utf8"),
        lookSchema,
      );
      if (doc.isErr()) {
        this.error(`Invalid /${LOOK_PATH}: ${doc.error}`);
      }
      const css = write(doc.value, readFileSync(theme, "utf8"));
      return css.isOk()
        ? css.value
        : this.error(`Invalid /${LOOK_PATH}: ${css.error}`);
    },
  };
}
