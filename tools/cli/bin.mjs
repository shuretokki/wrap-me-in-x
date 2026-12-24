#!/usr/bin/env node
// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";

const APP_URL = new URL("../../", import.meta.url).href;

// node prints a notice about this experimental stripping on each run.
process.removeAllListeners("warning");

// node refuses typescript below node_modules, where sites install us.
// https://nodejs.org/api/typescript.html#type-stripping-in-dependencies
registerHooks({
  load(url, context, next) {
    const path = url.startsWith(APP_URL)
      ? url.slice(APP_URL.length)
      : "";
    if (!path.endsWith(".ts") || path.startsWith("node_modules/")) {
      return next(url, context);
    }
    const src = readFileSync(new URL(url), "utf8");
    return {
      format: "module",
      shortCircuit: true,
      source: stripTypeScriptTypes(src),
    };
  },
});

await import("./main.ts");
