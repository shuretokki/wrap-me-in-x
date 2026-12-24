import { afterEach, beforeEach, expect, test } from "bun:test";
import { cpSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  makeWorkspace,
  removeWorkspace,
} from "../../src/boundary/site-output";
import { loadSite } from "../../tools/site/load";
import { validateSite } from "../../tools/site/validate";

const app = resolve(import.meta.dirname, "../..");
let site = "";

beforeEach(() => {
  site = makeWorkspace();
  for (const path of ["content", "static/media"]) {
    cpSync(join(app, path), join(site, path), {
      recursive: true,
    });
  }
});

afterEach(() => {
  removeWorkspace(site, true);
});

const put = (path: string, text: string) =>
  writeFileSync(join(site, path), text);
const found = () =>
  validateSite(site, app).map(({ file, field }) => `${file} ${field}`);

test("finds nothing wrong with our sample person", () => {
  expect(found()).toEqual([]);
  expect("site" in loadSite(site)).toBe(true);
});

test("names each broken file and field at once", () => {
  put("content/look.json", '{"light":{"accent":"#ffee88"}}');
  put("content/profile.json", "{oops");
  put("content/projects/extra.json", '{"name":"extra"}');
  const problems = found();
  expect(problems).toContain("content/look.json light.accent");
  expect(problems).toContain("content/profile.json ");
  expect(problems).toContain("content/projects/extra.json url");
  expect(loadSite(site)).toHaveProperty(
    "error",
    "Invalid /content/profile.json: Invalid JSON syntax",
  );
});

test("reports pictures that are not there", () => {
  rmSync(join(site, "static/media/bookbinder.webp"));
  expect(found()).toEqual([
    "content/projects/bookbinder.json picture.src",
  ]);
});

test("reports two projects with one address", () => {
  cpSync(
    join(site, "content/projects/bookbinder.json"),
    join(site, "content/projects/copy.json"),
  );
  expect(found()).toEqual(["content/projects/copy.json url"]);
});

test("reports files that nothing reads", () => {
  put("content/profil.json", "{}");
  expect(found()).toEqual(["content/profil.json "]);
});

test("reports an empty folder", () => {
  rmSync(join(site, "content"), { recursive: true });
  expect(found()).toEqual([
    "content/look.json ",
    "content/profile.json ",
  ]);
  expect(loadSite(site)).toHaveProperty(
    "error",
    "Missing /content/look.json",
  );
});

test("stops when our own theme is missing", () => {
  expect(() => validateSite(site, site)).toThrow("theme");
});

test("reports a content path that is a file", () => {
  rmSync(join(site, "content"), { recursive: true });
  put("content", "");
  expect(found()).toContain("content ");
});
