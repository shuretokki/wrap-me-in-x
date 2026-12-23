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

test("reads a command with its folder and options", () => {
  const res = parseArgs([
    "build",
    "me",
    "--out",
    "dist",
    "--json",
  ]);
  expect(res.json).toBe(true);
  expect(res.request).toEqual({
    command: "build",
    dir: "me",
    options: { out: "dist" },
  });
});

test("shows help without treating it as a mistake", () => {
  expect(parseArgs(["--help"]).help).toContain("validate");
  expect(parseArgs([]).code).toBe(2);
});
