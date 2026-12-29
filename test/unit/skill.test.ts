import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { z } from "zod";
import { parseJson } from "#boundary/json.ts";
import {
  lookSchema,
  profileSchema,
  workFields,
  workSchema,
} from "#lib/content/schema.ts";
import { parseArgs } from "#tools/cli/args.ts";

const SKILL_DIR = new URL(
  "../../skills/wrap-me-in-x/",
  import.meta.url,
);
const skill = readFileSync(new URL("SKILL.md", SKILL_DIR), "utf8");
const fields = readFileSync(
  new URL("references/content.md", SKILL_DIR),
  "utf8",
);

// follow limits of https://agentskills.io/specification
const MAX_NAME_CHARS = 64;
const MAX_DESCRIPTION_CHARS = 1024;
const MAX_COMPATIBILITY_CHARS = 500;
const MAX_SKILL_LINES = 500;

const branch = z.looseObject({
  properties: z.record(z.string(), z.unknown()).optional(),
  enum: z.array(z.unknown()).optional(),
  anyOf: z.array(z.unknown()).optional(),
  items: z.unknown().optional(),
});

/** Collect every field name and choice below one schema. */
function wordsOf(node: unknown): Array<string> {
  const doc = branch.safeParse(node);
  if (!doc.success) {
    return [];
  }
  const { properties = {}, anyOf = [], items } = doc.data;
  return [
    ...Object.keys(properties),
    ...(doc.data.enum ?? []).map(String),
    ...[...Object.values(properties), ...anyOf, items].flatMap(wordsOf),
  ];
}

function section(title: string) {
  const [, rest = ""] = fields.split(`\n## ${title}\n`);
  const [body = ""] = rest.split("\n## ");
  return body;
}

test.each([
  ["Profile", profileSchema],
  ["Work", workFields],
  ["Look", lookSchema],
])("explains every field and choice of %s", (title, schema) => {
  const shape = z.toJSONSchema(schema, {
    io: "input",
    unrepresentable: "any",
  });
  const text = section("Shared shapes") + section(title);
  const missing = wordsOf(shape).filter(
    (word) => !text.includes(`\`${word}\``),
  );
  expect(missing).toEqual([]);
});

test("shows posts that pass our own checks", () => {
  const posts = [...skill.matchAll(/```json work\n(.*?)```/gs)];
  expect(posts.length).toBeGreaterThan(0);
  for (const [, src = ""] of posts) {
    expect(parseJson(src, workSchema).isOk()).toBe(true);
  }
});

test("names commands that our tool accepts", () => {
  const rows = [...skill.matchAll(/^\| `(\w+ <dir>[^`]*)` \|/gm)];
  const names = rows.map(([, row = ""]) => {
    const args = row
      .replace("<dir>", "site")
      .replace('"Alex Doe"', "Alex")
      .split(" ");
    const { request } = parseArgs(args);
    expect(request).toMatchObject({ dir: "site" });
    return request?.command;
  });
  expect(new Set(names)).toEqual(
    new Set(["new", "validate", "dev", "build", "publish"]),
  );
});

test("names commands for a hosted draft", () => {
  const rows = [
    ...skill.matchAll(
      /^\| `(login|show|set|apply|upload|release|logout)([^`]*)` \|/gmu,
    ),
  ];
  const names = rows.map(([, name = "", tail = ""]) => {
    const args = (name + tail.replace('"New bio"', "New-bio")).split(
      " ",
    );
    return parseArgs(args).request?.command;
  });
  expect(new Set(names)).toEqual(
    new Set([
      "login",
      "show",
      "set",
      "apply",
      "upload",
      "release",
      "logout",
    ]),
  );
});

test("keeps to limits of its open format", () => {
  const [, head = ""] = skill.split(/^---$/m);
  const front = new Map(
    [...head.matchAll(/^([a-z-]+): (.+)$/gm)].map(
      ([, key = "", val = ""]) => [key, val],
    ),
  );
  const name = front.get("name") ?? "";
  expect(name).toBe(basename(SKILL_DIR.pathname));
  expect(name.length).toBeLessThanOrEqual(MAX_NAME_CHARS);
  const about = front.get("description") ?? "";
  expect(about.length).toBeWithin(1, MAX_DESCRIPTION_CHARS + 1);
  const needs = front.get("compatibility") ?? "";
  expect(needs.length).toBeLessThanOrEqual(MAX_COMPATIBILITY_CHARS);
  expect(skill.split("\n").length).toBeLessThan(MAX_SKILL_LINES);
});
