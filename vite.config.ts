import { join, resolve } from "node:path";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";
import type { UserConfig } from "vite";
import { lookPlugin } from "./tools/look/plugin.ts";
import { allowSitePictures, siteAdapter } from "./tools/site/media.ts";
import { sitePlugin } from "./tools/site/plugin.ts";

const appRoot = import.meta.dirname;
const siteRoot = resolve(process.env["WRAP_SITE_DIR"] || appRoot);
const workDir = process.env["WRAP_WORK_DIR"];

const viteConfig: UserConfig = {
  plugins: [
    sitePlugin(siteRoot, appRoot),
    lookPlugin(appRoot, siteRoot),
    sveltekit({
      adapter: siteAdapter(appRoot, siteRoot),
      prerender: { handleHttpError: allowSitePictures(siteRoot) },
      outDir:
        workDir === undefined ? ".svelte-kit" : join(workDir, "kit"),
    }),
  ],
};
if (workDir !== undefined) {
  viteConfig.cacheDir = join(workDir, "vite");
}
export default defineConfig(viteConfig);
