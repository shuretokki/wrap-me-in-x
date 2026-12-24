import { createHash } from "node:crypto";
import { join, resolve } from "node:path";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";
import type { UserConfig } from "vite";
import { THEME_BOOTSTRAP } from "./src/boundary/preferences.ts";
import { lookPlugin } from "./tools/look/plugin.ts";
import { allowSitePictures, siteAdapter } from "./tools/site/media.ts";
import { sitePlugin } from "./tools/site/plugin.ts";

const appRoot = import.meta.dirname;
const siteRoot = resolve(process.env["WRAP_SITE_DIR"] || appRoot);
const workDir = process.env["WRAP_WORK_DIR"];
// sites never ship our studio, which has routes of its own.
const studio = process.env["WRAP_APP"] === "studio";

const themeScript = createHash("sha256")
  .update(THEME_BOOTSTRAP)
  .digest("base64");
const policy = {
  "default-src": ["self"],
  "script-src": ["self", `sha256-${themeScript}`],
  // sveltekit hides its screen reader announcer with this inline style.
  "style-src": [
    "self",
    "unsafe-hashes",
    "sha256-S8qMpvofolR8Mpjy4kQvEm7m1q8clzU4dfDH0AmvZjo=",
  ],
  "connect-src": ["self", "https://api.github.com"],
  "img-src": ["self", "data:"],
  "object-src": ["none"],
  "base-uri": ["self"],
  "form-action": ["none"],
} satisfies NonNullable<
  NonNullable<Parameters<typeof sveltekit>[0]>["csp"]
>["directives"];

const viteConfig: UserConfig = {
  plugins: [
    sitePlugin(siteRoot, appRoot),
    lookPlugin(appRoot, siteRoot),
    sveltekit({
      adapter: siteAdapter(appRoot, siteRoot),
      prerender: { handleHttpError: allowSitePictures(siteRoot) },
      // a missing page can sit at any depth, where "./" would fail.
      paths: { relative: false },
      ...(studio
        ? {
            files: {
              routes: "src/studio/routes",
              appTemplate: "src/studio/app.html",
            },
          }
        : { csp: { mode: "hash", directives: policy } }),
      outDir:
        workDir === undefined ? ".svelte-kit" : join(workDir, "kit"),
    }),
  ],
};
if (workDir !== undefined) {
  viteConfig.cacheDir = join(workDir, "vite");
}
export default defineConfig(viteConfig);
