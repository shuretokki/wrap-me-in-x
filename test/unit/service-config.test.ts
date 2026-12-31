import { afterEach, beforeEach, expect, test } from "bun:test";
import config from "#cloudflare.config.ts";

const envOf = (mode: string) =>
  config({ mode, isPreview: false }).worker.env;

test("offers passwords only in a sandbox build", () => {
  for (const mode of ["production", "development", "staging"]) {
    expect(envOf(mode).LOCAL_SIGN_IN).toBe(false);
  }
  expect(envOf("sandbox").LOCAL_SIGN_IN).not.toBe(false);
});

const SETUP_ENV_KEYS = [
  "WRAP_APP_ORIGIN",
  "WRAP_PAGES_ORIGIN",
  "WRAP_CONTACT_EMAIL",
  "WRAP_OWNER_GITHUB_ID",
  "WRAP_TEST_VERSION",
  "WRAP_INDEX_PAGES",
] as const;
const PREVIOUS_SETUP_ENV = new Map(
  SETUP_ENV_KEYS.map((key) => [key, process.env[key]]),
);

beforeEach(() => {
  for (const key of SETUP_ENV_KEYS) {
    delete process.env[key];
  }
});

afterEach(() => {
  for (const [key, val] of PREVIOUS_SETUP_ENV) {
    if (val === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = val;
    }
  }
});

test("needs a contact before our service goes public", () => {
  process.env["WRAP_CONTACT_EMAIL"] = "";
  expect(() => envOf("production")).not.toThrow();
  process.env["WRAP_APP_ORIGIN"] = "https://studio.example";
  process.env["WRAP_OWNER_GITHUB_ID"] = "42";
  expect(() => envOf("production")).toThrow("WRAP_CONTACT_EMAIL");
  process.env["WRAP_CONTACT_EMAIL"] = "hello@studio.example";
  expect(() => envOf("production")).not.toThrow();
});

test("lets a test version for one person go without a contact", () => {
  process.env["WRAP_CONTACT_EMAIL"] = "";
  process.env["WRAP_APP_ORIGIN"] = "https://studio.example";
  process.env["WRAP_OWNER_GITHUB_ID"] = "42";
  process.env["WRAP_TEST_VERSION"] = "on";
  expect(() => envOf("production")).not.toThrow();
  expect(envOf("sandbox").LOCAL_SIGN_IN).toBe(false);
  process.env["WRAP_OWNER_GITHUB_ID"] = "robin";
  expect(() => envOf("production")).toThrow("WRAP_OWNER_GITHUB_ID");
});

test("requires an owner for public origins and test versions", () => {
  process.env["WRAP_PAGES_ORIGIN"] = "https://pages.example";
  expect(() => envOf("production")).toThrow("WRAP_OWNER_GITHUB_ID");
  delete process.env["WRAP_PAGES_ORIGIN"];
  process.env["WRAP_TEST_VERSION"] = "on";
  expect(() => envOf("production")).toThrow("WRAP_OWNER_GITHUB_ID");
  process.env["WRAP_TEST_VERSION"] = "off";
  expect(() => envOf("production")).toThrow("WRAP_TEST_VERSION");
});

test("opens pages to search engines only when somebody says so", () => {
  const { INDEX_PAGES: closed } = envOf("production");
  process.env["WRAP_INDEX_PAGES"] = "on";
  expect(envOf("production").INDEX_PAGES).not.toEqual(closed);
  process.env["WRAP_INDEX_PAGES"] = "yes";
  expect(() => envOf("production")).toThrow("WRAP_INDEX_PAGES");
});

test("lets our requests refuse a redirect on Cloudflare", () => {
  const { worker } = config({ mode: "production", isPreview: false });
  expect(worker.compatibilityFlags).toContain("fetch_redirect_error");
});

test("binds an edge rate limit for terminal bearer checks", () => {
  expect(envOf("production").CLI_BEARER_LIMIT).toMatchObject({
    type: "rate-limit",
    simple: { limit: 30, period: 60 },
  });
});
