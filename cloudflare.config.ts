import { bindings, defineConfig } from "cf/config";

/** Names a database on this computer only. */
const LOCAL_DATABASE = "00000000-0000-4000-8000-000000000001";
const APP_ORIGIN = "http://localhost:5173";
const PAGES_ORIGIN = "http://127.0.0.1:5173";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/**
 * Read a contact for our privacy page.
 *
 * @param origin - Address where people will sign in.
 * @returns Email address, or empty text on this computer.
 * @throws An error when a public address has no contact.
 */
function contactFor(origin: string) {
  const email = process.env["WRAP_CONTACT_EMAIL"]?.trim() ?? "";
  if (email === "" && !LOCAL_HOSTS.has(new URL(origin).hostname)) {
    throw new Error("Set WRAP_CONTACT_EMAIL before you go public.");
  }
  return email;
}

export default defineConfig(({ mode }) => ({
  worker: {
    name: "wrap-me-in-x-service",
    compatibilityDate: "2026-12-01",
    compatibilityFlags: ["nodejs_compat"],
    env: {
      DB: bindings.d1({
        id: process.env["WRAP_DATABASE_ID"] ?? LOCAL_DATABASE,
        name: "wrap-me-in-x",
      }),
      ASSETS: bindings.assets(),
      FILES: bindings.r2({ name: "wrap-me-in-x" }),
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
      BETTER_AUTH_SECRET: bindings.secret(),
      GITHUB_CLIENT_ID: bindings.secret(),
      GITHUB_CLIENT_SECRET: bindings.secret(),
      // passwords exist only for tests on one computer.
      LOCAL_SIGN_IN: mode === "sandbox" && bindings.text("on"),
    },
  },
}));
