import { createHash } from "node:crypto";
import { join, resolve } from "node:path";
import cloudflare from "@sveltejs/adapter-cloudflare";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";
import type { UserConfig } from "vite";
import { hasSteps } from "#lib/content/work-fields.ts";
import { ICON_SETS } from "#lib/icons/names.ts";
import { loadSite } from "#tools/site/load.ts";
import { THEME_BOOTSTRAP } from "./src/boundary/preferences.ts";
import { iconPlugin } from "./tools/icons/plugin.ts";
import { lookPlugin } from "./tools/look/plugin.ts";
import { releasePlugin } from "./tools/release/plugin.ts";
import { buildCalendar } from "./tools/site/calendar.ts";
import { allowSitePictures, siteAdapter } from "./tools/site/media.ts";
import { sitePlugin } from "./tools/site/plugin.ts";

const appRoot = import.meta.dirname;
const siteRoot = resolve(process.env["WRAP_SITE_DIR"] || appRoot);
const workDir = process.env["WRAP_WORK_DIR"];
const app = process.env["WRAP_APP"];
// sites never ship our studio or our product pages.
// a preview can put one app in a folder of another one.
const folder = process.env["WRAP_BASE_DIR"];
const own =
  app === "studio" || app === "product" || app === "service"
    ? app
    : undefined;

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
  "connect-src":
    own === "service" ? ["self"] : ["self", "https://api.github.com"],
  "img-src": ["self", "data:"],
  "frame-src": [
    "https://www.youtube-nocookie.com",
    "https://player.vimeo.com",
    "https://open.spotify.com",
    "https://w.soundcloud.com",
  ],
  "object-src": ["none"],
  "base-uri": ["self"],
  "form-action": ["none"],
} satisfies NonNullable<
  NonNullable<Parameters<typeof sveltekit>[0]>["csp"]
>["directives"];

// each release has its own folder. A page of an older release then asks
// our server for a file, which finds what it kept.
// no name may start with another one, so all have eight characters.
const appDir =
  own === "service" ? `_app/${Date.now().toString(36)}` : "_app";
const calendar =
  own === undefined || own === "studio"
    ? buildCalendar(siteRoot)
    : undefined;

const icons =
  own === "product"
    ? (["hugeicons"] as const)
    : own === undefined
      ? undefined
      : ICON_SETS;

const viteConfig: UserConfig = {
  plugins: [
    sitePlugin(siteRoot, appRoot, calendar),
    lookPlugin(appRoot, siteRoot),
    iconPlugin(appRoot, siteRoot, icons),
    own === "service" && releasePlugin(appDir),
    sveltekit({
      appDir,
      adapter:
        own === "service"
          ? cloudflare({ persistState: true })
          : siteAdapter(appRoot, siteRoot, calendar),
      prerender: {
        handleHttpError: allowSitePictures(siteRoot),
        handleUnseenRoutes: ({ routes, message }) => {
          const site = loadSite(siteRoot);
          if (
            routes.length !== 1 ||
            routes[0] !== "/post/[id]" ||
            "error" in site ||
            site.docs.work.some(hasSteps)
          ) {
            throw new Error(message);
          }
        },
      },
      // a missing page can sit at any depth, where "./" would fail.
      paths: {
        relative: false,
        base: folder === undefined ? "" : `/${folder}`,
      },
      ...(own !== undefined && {
        files: {
          routes: `src/${own}/routes`,
          appTemplate: `src/${own}/app.html`,
          ...(own === "service" && {
            assets: "src/service/static",
            hooks: { server: "src/service/hooks.server" },
          }),
        },
      }),
      ...(own !== "studio" && {
        csp: { mode: "hash", directives: policy },
      }),
      outDir:
        workDir === undefined ? ".svelte-kit" : join(workDir, "kit"),
    }),
  ],
};
if (own === "service") {
  // our policy for people's pages allows files, and no fonts as data.
  viteConfig.build = { assetsInlineLimit: 0 };
}
if (workDir !== undefined) {
  viteConfig.cacheDir = join(workDir, "vite");
}
export default defineConfig(viteConfig);
