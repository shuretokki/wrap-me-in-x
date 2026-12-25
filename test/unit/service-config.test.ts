import { expect, test } from "bun:test";
import config from "../../cloudflare.config";

const envOf = (mode: string) =>
  config({ mode, isPreview: false }).worker.env;

test("offers passwords only in a sandbox build", () => {
  for (const mode of ["production", "development", "staging"]) {
    expect(envOf(mode).LOCAL_SIGN_IN).toBe(false);
  }
  expect(envOf("sandbox").LOCAL_SIGN_IN).not.toBe(false);
});
