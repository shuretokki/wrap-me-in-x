import { resolve } from "node:path";
import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
  envDir: false,
  publicDir: false,
  plugins: [
    cloudflare({
      persistState: {
        path: resolve(import.meta.dirname, "../../.cloudflare/state"),
      },
      remoteBindings: false,
      types: { generate: false },
    }),
  ],
});
