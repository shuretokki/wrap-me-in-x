import { expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import project from "../../content/work/bookbinder.json";
import { parseJson } from "../../src/boundary/json";
import {
  profileSchema,
  workSchema,
} from "../../src/lib/content/schema";

const root = new URL("../../content/", import.meta.url);

test("validates profile content", async () => {
  const text = await Bun.file(new URL("profile.json", root)).text();
  expect(parseJson(text, profileSchema).isOk()).toBe(true);
});

const paths = [
  ...new Bun.Glob("work/*.json").scanSync(fileURLToPath(root)),
];
test("has work to validate", () => {
  expect(paths.length).toBeGreaterThan(0);
});

for (const path of paths) {
  test(`validates ${path}`, async () => {
    const text = await Bun.file(new URL(path, root)).text();
    expect(parseJson(text, workSchema).isOk()).toBe(true);
  });
}

function check(doc: unknown) {
  return parseJson(JSON.stringify(doc), workSchema).isOk();
}

test("needs only a title and rejects broken or unknown fields", () => {
  expect(check({ title: "Poster" })).toBe(true);
  expect(check({ ...project, title: " " })).toBe(false);
  expect(check({ ...project, extra: true })).toBe(false);
  expect(check({ title: "Poster", date: "2026-13" })).toBe(false);
  const links = [{ url: "http://example.com" }];
  expect(check({ title: "Poster", links })).toBe(false);
  expect(parseJson("{", workSchema).isErr()).toBe(true);
});
