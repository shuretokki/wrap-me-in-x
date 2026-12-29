import { bindings, defineConfig } from "cf/config";
import {
  accountStorage,
  SETUP_NAME,
} from "./src/service/cloudflare-bindings.ts";

const APP_ORIGIN = "http://localhost:5173";
const PAGES_ORIGIN = "http://127.0.0.1:5173";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const cliBearerRequestsPerMinute = 30;

/**
 * Read who runs this setup.
 *
 * @returns GitHub account ID as digits, or empty text.
 * @throws Error if a nonempty ID contains anything other than digits.
 */
function ownerId() {
  const id = process.env["WRAP_OWNER_GITHUB_ID"]?.trim() ?? "";
  if (!/^\d*$/.test(id)) {
    throw new Error("WRAP_OWNER_GITHUB_ID takes a number.");
  }
  return id;
}

/**
 * Read a contact for our privacy page.
 *
 * @param need - Whether this setup requires a contact.
 * @returns Contact email, or empty text if contact is optional.
 * @throws Error if this setup requires a contact and none is set.
 */
function contactFor(need: boolean) {
  const email = process.env["WRAP_CONTACT_EMAIL"]?.trim() ?? "";
  if (email === "" && need) {
    throw new Error("Set WRAP_CONTACT_EMAIL before you go public.");
  }
  return email;
}

/**
 * Read a setting that is either on or left out.
 *
 * @param name - Environment variable to read.
 * @returns "on", or empty text when nothing is set.
 * @throws Error if it holds any other text.
 */
function switchFor(name: string) {
  const val = process.env[name]?.trim() ?? "";
  if (val !== "" && val !== "on") {
    throw new Error(`${name} takes 'on' or empty text.`);
  }
  return val;
}

export default defineConfig(({ mode }) => {
  const app = process.env["WRAP_APP_ORIGIN"] ?? APP_ORIGIN;
  const pages = process.env["WRAP_PAGES_ORIGIN"] ?? PAGES_ORIGIN;
  const owner = ownerId();
  const test = switchFor("WRAP_TEST_VERSION");
  const local = [app, pages].every((url) =>
    LOCAL_HOSTS.has(new URL(url).hostname),
  );
  if (owner === "" && (!local || test === "on")) {
    throw new Error("Set WRAP_OWNER_GITHUB_ID before you build.");
  }
  return {
    worker: {
      name: `${SETUP_NAME}-service`,
      compatibilityDate: "2026-12-01",
      // requests that refuse a redirect fail without our second flag.
      compatibilityFlags: ["nodejs_compat", "fetch_redirect_error"],
      env: {
        ...accountStorage(),
        ASSETS: bindings.assets(),
        CLI_BEARER_LIMIT: bindings.rateLimit({
          namespace: "46021",
          simple: { limit: cliBearerRequestsPerMinute, period: 60 },
        }),
        APP_ORIGIN: bindings.text(app),
        // people's pages live apart from where anybody signs in.
        PAGES_ORIGIN: bindings.text(pages),
        CONTACT_EMAIL: bindings.text(
          contactFor(!local && test !== "on"),
        ),
        OWNER_GITHUB_ID: bindings.text(owner),
        TEST_VERSION: bindings.text(test),
        INDEX_PAGES: bindings.text(switchFor("WRAP_INDEX_PAGES")),
        BETTER_AUTH_SECRET: bindings.secret(),
        GITHUB_CLIENT_ID: bindings.secret(),
        GITHUB_CLIENT_SECRET: bindings.secret(),
        // passwords exist only for tests on one computer.
        LOCAL_SIGN_IN:
          mode === "sandbox" && test !== "on" && bindings.text("on"),
      },
    },
  };
});
