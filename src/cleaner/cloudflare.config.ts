import { defineConfig, triggers } from "cf/config";
import {
  accountStorage,
  SETUP_NAME,
} from "#service/cloudflare-bindings.ts";

export default defineConfig(() => ({
  worker: {
    name: `${SETUP_NAME}-cleaner`,
    entrypoint: "./index.ts",
    compatibilityDate: "2026-12-26",
    compatibilityFlags: ["nodejs_compat"],
    env: accountStorage(),
    triggers: [triggers.scheduled({ schedule: "17 3 * * *" })],
    workersDev: false,
    previewUrls: false,
    observability: { enabled: true, traces: { enabled: true } },
  },
}));
