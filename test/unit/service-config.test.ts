import { afterEach, expect, test } from "bun:test";
import config from "#cloudflare.config.ts";

const envOf = (mode: string) =>
  config({ mode, isPreview: false }).worker.env;

test("offers passwords only in a sandbox build", () => {
  for (const mode of ["production", "development", "staging"]) {
    expect(envOf(mode).LOCAL_SIGN_IN).toBe(false);
  }
  expect(envOf("sandbox").LOCAL_SIGN_IN).not.toBe(false);
});

const { WRAP_APP_ORIGIN, WRAP_CONTACT_EMAIL, WRAP_TESTER_GITHUB_ID } =
  process.env;

afterEach(() => {
  Object.assign(process.env, {
    WRAP_APP_ORIGIN: WRAP_APP_ORIGIN ?? "http://localhost:5173",
    WRAP_CONTACT_EMAIL: WRAP_CONTACT_EMAIL ?? "",
    WRAP_TESTER_GITHUB_ID: WRAP_TESTER_GITHUB_ID ?? "",
  });
});

test("needs a contact before our service goes public", () => {
  process.env["WRAP_CONTACT_EMAIL"] = "";
  expect(() => envOf("production")).not.toThrow();
  process.env["WRAP_APP_ORIGIN"] = "https://studio.example";
  expect(() => envOf("production")).toThrow("WRAP_CONTACT_EMAIL");
  process.env["WRAP_CONTACT_EMAIL"] = "hello@studio.example";
  expect(() => envOf("production")).not.toThrow();
});

test("lets a test version for one person go without a contact", () => {
  process.env["WRAP_CONTACT_EMAIL"] = "";
  process.env["WRAP_APP_ORIGIN"] = "https://studio.example";
  process.env["WRAP_TESTER_GITHUB_ID"] = "42";
  expect(() => envOf("production")).not.toThrow();
  process.env["WRAP_TESTER_GITHUB_ID"] = "robin";
  expect(() => envOf("production")).toThrow("WRAP_TESTER_GITHUB_ID");
});

test("lets our requests refuse a redirect on Cloudflare", () => {
  const { worker } = config({ mode: "production", isPreview: false });
  expect(worker.compatibilityFlags).toContain("fetch_redirect_error");
});
