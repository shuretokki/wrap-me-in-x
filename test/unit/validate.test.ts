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
  put("content/work/extra.json", '{"text":"extra"}');
  const problems = found();
  expect(problems).toContain("content/look.json light.accent");
  expect(problems).toContain("content/profile.json ");
  expect(problems).toContain("content/work/extra.json title");
  expect(loadSite(site)).toHaveProperty(
    "error",
    "Invalid /content/profile.json: Invalid JSON syntax",
  );
});

test("reports pictures that are not there", () => {
  rmSync(join(site, "static/media/bookbinder.webp"));
  expect(found()).toEqual([
    "content/work/bookbinder.json pictures.0.src",
  ]);
});

test("checks a background image like any other picture", () => {
  const image = { src: "/media/none.webp", width: 9, height: 9 };
  put("content/look.json", JSON.stringify({ background: { image } }));
  expect(found()).toEqual(["content/look.json background.image.src"]);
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
