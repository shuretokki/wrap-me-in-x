import { bindings, defineConfig } from "cf/config";
import {
  accountStorage,
  SETUP_NAME,
} from "./src/service/cloudflare-bindings.ts";

const APP_ORIGIN = "http://localhost:5173";
const PAGES_ORIGIN = "http://127.0.0.1:5173";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/**
 * Read who may sign in to a test version.
 *
 * @returns Number of one GitHub account, or empty text for everybody.
 * @throws An error when a value is not a number.
 */
function testerId() {
  const id = process.env["WRAP_TESTER_GITHUB_ID"]?.trim() ?? "";
  if (!/^\d*$/.test(id)) {
    throw new Error("WRAP_TESTER_GITHUB_ID takes a number.");
  }
  return id;
}

/**
 * Read a contact for our privacy page.
 *
 * @param origin - Address where people will sign in.
 * @returns Email address, or empty text on this computer and in a test
 * version.
 * @throws An error when a public address has no contact.
 */
function contactFor(origin: string) {
  const email = process.env["WRAP_CONTACT_EMAIL"]?.trim() ?? "";
  const open =
    testerId() === "" && !LOCAL_HOSTS.has(new URL(origin).hostname);
  if (email === "" && open) {
    throw new Error("Set WRAP_CONTACT_EMAIL before you go public.");
  }
  return email;
}

export default defineConfig(({ mode }) => ({
  worker: {
    name: `${SETUP_NAME}-service`,
    compatibilityDate: "2026-12-01",
    // requests that refuse a redirect fail without our second flag.
    compatibilityFlags: ["nodejs_compat", "fetch_redirect_error"],
    env: {
      ...accountStorage(),
      ASSETS: bindings.assets(),
      APP_ORIGIN: bindings.text(
        process.env["WRAP_APP_ORIGIN"] ?? APP_ORIGIN,
      ),
      // people's pages live apart from where anybody signs in.
      PAGES_ORIGIN: bindings.text(
        process.env["WRAP_PAGES_ORIGIN"] ?? PAGES_ORIGIN,
      ),
      CONTACT_EMAIL: bindings.text(
        contactFor(process.env["WRAP_APP_ORIGIN"] ?? APP_ORIGIN),
      ),
      TESTER_GITHUB_ID: bindings.text(testerId()),
      BETTER_AUTH_SECRET: bindings.secret(),
      GITHUB_CLIENT_ID: bindings.secret(),
      GITHUB_CLIENT_SECRET: bindings.secret(),
      // passwords exist only for tests on one computer.
      LOCAL_SIGN_IN: mode === "sandbox" && bindings.text("on"),
    },
  },
}));
