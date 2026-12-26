import { bindings } from "cf/config";

const LOCAL_DATABASE_ID = "00000000-0000-4000-8000-000000000001";

/** Name that storage and Workers of one setup share. */
export const SETUP_NAME =
  process.env["WRAP_SETUP_NAME"] ?? "wrap-me-in-x";

/**
 * Bind both Workers to shared account storage.
 *
 * @returns Shared database and bucket bindings. Without a configured
 * database ID, both Workers use a local database ID.
 */
export function accountStorage() {
  return {
    DB: bindings.d1({
      id: process.env["WRAP_DATABASE_ID"] ?? LOCAL_DATABASE_ID,
      name: SETUP_NAME,
    }),
    FILES: bindings.r2({ name: SETUP_NAME }),
  };
}
