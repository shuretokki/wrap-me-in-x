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
import {
  WORK_RESULT_LIMIT_CHARS,
  WORK_ROLE_LIMIT_CHARS,
} from "../../src/lib/content/work-fields";
import { orderWork } from "../../src/lib/content/work-order";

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

test("accepts a title alone and rejects unknown fields", () => {
  expect(check({ title: "Poster" })).toBe(true);
  expect(check({ ...project, title: " " })).toBe(true);
  expect(check({ ...project, extra: true })).toBe(false);
  expect(check({ title: "Poster", date: "2026-13" })).toBe(false);
  const links = [{ url: "http://example.com" }];
  expect(check({ title: "Poster", links })).toBe(false);
  expect(parseJson("{", workSchema).isErr()).toBe(true);
});

test("checks optional pin, role and result fields", () => {
  const title = "Poster";
  const role = "x".repeat(WORK_ROLE_LIMIT_CHARS);
  expect(
    workSchema.parse({ title, pinned: true, role: ` ${role} ` }),
  ).toMatchObject({ pinned: true, role });
  expect(check({ title, role: "", result: null })).toBe(true);
  expect(check({ title, pinned: "true" })).toBe(false);
  expect(check({ title, role: `${role}x` })).toBe(false);
  const val = "x".repeat(WORK_RESULT_LIMIT_CHARS + 1);
  expect(check({ title, result: val })).toBe(false);
});

test("moves four pins forward and keeps overflow in order", () => {
  const flags = [false, true, true, false, true, true, true, false];
  const work = flags.map((pin, id) => ({ id, pinned: pin }));
  const order = orderWork(work);
  expect(order.map(({ entry }) => entry.id)).toEqual([
    1, 2, 4, 5, 0, 3, 6, 7,
  ]);
  expect(order.map(({ pinned }) => pinned)).toEqual([
    true,
    true,
    true,
    true,
    false,
    false,
    false,
    false,
  ]);
  expect(work.map(({ id }) => id)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  expect(work[6]?.pinned).toBe(true);
});

test("keeps ordinary work in place and accepts no work", () => {
  const work = [{ id: 0 }, { id: 1, pinned: false }];
  expect(orderWork(work)).toEqual(
    work.map((entry) => ({ entry, pinned: false })),
  );
  expect(orderWork([])).toEqual([]);
});
