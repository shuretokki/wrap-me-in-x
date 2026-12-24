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
  const res = parseArgs(["build", "me", "--out", "dist", "--json"]);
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

function publish(...args: Array<string>) {
  return parseArgs(["publish", "me", ...args]);
}

test("publishes to a live address or to a separate link", () => {
  expect(publish().message).toContain("--origin or --preview");
  expect(publish("--preview", "draft").request?.options).toEqual({
    preview: "draft",
  });
  const live = ["--origin", "https://me.example"];
  expect(publish(...live, "--dry-run").request).toBeDefined();
  const typo = publish("--origin", "--dry-run", ...live);
  expect(typo.request).toBeUndefined();
  expect(publish("--origin", "http://me.example").request).toBe(
    undefined,
  );
  expect(publish("--preview", "--dry-run").request).toBeUndefined();
  expect(publish(...live, "--preview", "x").message).toContain(
    "cannot be used",
  );
});
