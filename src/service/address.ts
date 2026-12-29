import { err, ok } from "neverthrow";
import type { Result } from "neverthrow";

export const RESERVED_ADDRESSES: ReadonlySet<string> = new Set([
  "api",
  "media",
  "cover",
  "studio",
  "home",
  "account",
  "device",
  "sign-in",
  "admin",
  "privacy",
  "terms",
  "docs",
  "help",
  "support",
  "about",
  "login",
  "logout",
  "settings",
  "www",
  "mail",
  "static",
  "assets",
  "_app",
  "404",
  "robots",
  "sitemap",
  "security",
  "status",
  "blog",
  "wrap",
  "report",
]);

const MIN_ADDRESS_CHARS = 3;
const MAX_ADDRESS_CHARS = 30;
const ADDRESS_PATTERN = /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/u;

/**
 * Check a public site address after removing surrounding space.
 *
 * @param raw - Address name a person entered.
 * @returns Lowercase address or a message to correct an invalid name.
 */
export function checkAddress(raw: string): Result<string, string> {
  const text = raw.trim();
  const name = text.toLowerCase();
  if (RESERVED_ADDRESSES.has(name)) {
    return err("That name is reserved. Choose another address.");
  }
  if (
    name.length < MIN_ADDRESS_CHARS ||
    name.length > MAX_ADDRESS_CHARS
  ) {
    return err(
      `Use ${MIN_ADDRESS_CHARS} to ${MAX_ADDRESS_CHARS} characters.`,
    );
  }
  if (!ADDRESS_PATTERN.test(text)) {
    return err(
      "Use letters A to Z and digits. Put single hyphens between them.",
    );
  }
  return ok(name);
}
