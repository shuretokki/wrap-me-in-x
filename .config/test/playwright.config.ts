import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

const host = "127.0.0.1";
const baseURL = `http://${host}:4173`;

const LOCAL_DATABASE = "00000000-0000-4000-8000-000000000001";
const launchOptions = { args: ["--enable-gpu"] };
const MAX_DIFF_PIXEL_RATIO = 0.01;

export default defineConfig({
  testDir: "../../test/e2e",
  outputDir: "../../reports/playwright",
  snapshotPathTemplate:
    "{testDir}/looks/{arg}-{projectName}-{platform}{ext}",
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: MAX_DIFF_PIXEL_RATIO },
  },
  timeout: 60_000,
  workers: 4,
  use: { baseURL },
  webServer: [
    {
      command: `bun run build && bun run preview --host ${host} --port 4173 --strictPort`,
      cwd: "../..",
      url: baseURL,
      env: { WRAP_SITE_ORIGIN: "https://robin.example" },
    },
    {
      command: `bun run build && bun run preview --host ${host} --port 4175 --strictPort`,
      cwd: "../..",
      url: `http://${host}:4175`,
      env: {
        WRAP_APP: "studio",
        WRAP_WORK_DIR: "node_modules/.cache/studio",
        WRAP_BUILD_DIR: "node_modules/.cache/studio/build",
      },
    },
    {
      command:
        "bun run build && " +
        `bun run preview --host ${host} --port 4176 --strictPort`,
      cwd: "../..",
      url: `http://${host}:4176`,
      env: {
        WRAP_APP: "product",
        WRAP_WORK_DIR: "node_modules/.cache/product",
        WRAP_BUILD_DIR: "node_modules/.cache/product/build",
      },
    },
    {
      command:
        "bunx --no-install vite build --mode sandbox && " +
        `bunx --no-install cf d1 migrations apply ${LOCAL_DATABASE} --local --dir src/service/migrations && ` +
        `bunx --no-install vite preview --mode sandbox --host ${host} --port 4177 --strictPort`,
      cwd: "../..",
      url: `http://localhost:4177/studio`,
      env: {
        WRAP_APP: "service",
        WRAP_WORK_DIR: "node_modules/.cache/service",
        WRAP_APP_ORIGIN: "http://localhost:4177",
        WRAP_PAGES_ORIGIN: `http://${host}:4177`,
        WRAP_OWNER_GITHUB_ID: "42",
        BETTER_AUTH_SECRET: randomBytes(32).toString("base64"),
        GITHUB_CLIENT_ID: "none",
        GITHUB_CLIENT_SECRET: "none",
      },
    },
  ],
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions,
      },
    },
    {
      name: "narrow-touch",
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 320, height: 720 },
        launchOptions,
      },
    },
    {
      name: "mobile-landscape",
      use: devices["iPhone 13 landscape"],
    },
    {
      name: "firefox",
      testIgnore: "looks.spec.ts",
      use: {
        ...devices["Desktop Firefox"],
        viewport: { width: 412, height: 800 },
      },
    },
  ],
});
