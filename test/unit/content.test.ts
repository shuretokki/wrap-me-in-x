import { expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import profile from "../../content/profile.json";
import project from "../../content/work/bookbinder.json";
import { parseJson } from "../../src/boundary/json";
import {
  profileFileSchema,
  profileSchema,
  workSchema,
} from "../../src/lib/content/schema";

const root = new URL("../../content/", import.meta.url);

test("validates profile content", async () => {
  const text = await Bun.file(new URL("profile.json", root)).text();
  expect(parseJson(text, profileSchema).isOk()).toBe(true);
});

test("keeps a main address of an older profile as a link", async () => {
  const { links: _, ...rest } = profile;
  const main = "https://github.com/robin";
  const read = (doc: {
    url?: string;
    links?: Array<{ url: string }> | null;
  }) => profileFileSchema.safeParse({ ...rest, ...doc }).data?.links;
  expect(read({ url: main })).toEqual([{ url: main }]);
  const more = [{ url: "https://x.com/robin" }];
  expect(read({ url: main, links: more })).toEqual([
    { url: main },
    ...more,
  ]);
  const most = Array.from({ length: 8 }, () => ({ url: main }));
  expect(read({ url: main, links: most })).toHaveLength(9);
  expect(read({ url: main, links: null })).toHaveLength(1);
  expect(read({})).toBeUndefined();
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
