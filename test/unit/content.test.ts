import { expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import project from "../../content/projects/bookbinder.json";
import { parseJson } from "../../src/boundary/json";
import {
  profileSchema,
  projectSchema,
} from "../../src/lib/content/schema";

const root = new URL("../../content/", import.meta.url);

test("validates profile content", async () => {
  const text = await Bun.file(
    new URL("profile.json", root),
  ).text();
  expect(parseJson(text, profileSchema).isOk()).toBe(true);
});

const paths = [
  ...new Bun.Glob("projects/*.json").scanSync(
    fileURLToPath(root),
  ),
];
test("has project content to validate", () => {
  expect(paths.length).toBeGreaterThan(0);
});

for (const path of paths) {
  test(`validates ${path}`, async () => {
    const text = await Bun.file(new URL(path, root)).text();
    expect(parseJson(text, projectSchema).isOk()).toBe(true);
  });
}

test("rejects broken JSON and projects with missing or additional fields", () => {
  const draft = Object.fromEntries(
    Object.entries(project).filter(([key]) => key !== "text"),
  );
  expect(
    parseJson(JSON.stringify(draft), projectSchema).isErr(),
  ).toBe(true);
  expect(
    projectSchema.safeParse({ ...project, extra: true }).success,
  ).toBe(false);
  expect(parseJson("{", projectSchema).isErr()).toBe(true);
});

test("accepts an absent project link and rejects a non-HTTPS link", () => {
  const { link, ...draft } = project;
  expect(projectSchema.safeParse(draft).success).toBe(true);
  expect(
    projectSchema.safeParse({
      ...draft,
      link: { ...link, url: "http://example.com" },
    }).success,
  ).toBe(false);
});
