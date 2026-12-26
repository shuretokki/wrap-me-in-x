import { bindings, defineConfig } from "cf/config";
import { SETUP_NAME } from "#service/cloudflare-bindings.ts";

export default defineConfig(() => ({
  worker: {
    name: `${SETUP_NAME}-pages`,
    entrypoint: "./index.ts",
    compatibilityDate: "2026-12-26",
    env: {
      SERVICE: bindings.worker({ worker: `${SETUP_NAME}-service` }),
    },
  },
}));
