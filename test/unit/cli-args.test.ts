import { expect, test } from "bun:test";
import { parseArgs } from "../../tools/cli/args.ts";

test("rejects a missing folder in JSON mode", () => {
  const res = parseArgs(["validate", "--json"]);
  expect(res.json).toBe(true);
  expect(res.request).toBeUndefined();
  expect(res.message).toContain("dir");
});

test("rejects unknown options and missing option values", () => {
  expect(parseArgs(["dev", "site", "--wat"]).message).toContain(
    "--wat",
  );
  expect(parseArgs(["build", "site", "--out"]).message).toContain(
    "--out",
  );
});
