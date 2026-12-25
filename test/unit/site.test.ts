import { expect, test } from "bun:test";
import { join, resolve } from "node:path";
import profile from "../../content/profile.json";
import post from "../../content/work/bookbinder.json";
import {
  makeWorkspace,
  removeWorkspace,
  writeStarter,
} from "../../src/boundary/site-output.ts";
import { loadSite } from "../../tools/site/load.ts";
import { validateSite } from "../../tools/site/validate.ts";

const appRoot = resolve(import.meta.dirname, "../..");

test("loads an external site and sorts projects", () => {
  const dir = makeWorkspace();
  try {
    const made = writeStarter(
      join(dir, "site"),
      {
        "content/profile.json": { ...profile, name: "Alex Vale" },
        "content/look.json": {
          background: { effect: "none" },
          motion: "off",
        },
        "content/work/a.json": { ...post, title: "Zine" },
        "content/work/b.json": { ...post, title: "Book" },
        "content/work/c.json": { title: "Undated", text: "Old." },
        "content/work/d.json": { ...post, title: "New", date: "2099" },
      },
      new Map(),
    );
    expect(made.isOk()).toBe(true);
    const doc = loadSite(join(dir, "site"));
    if ("error" in doc) {
      throw new Error(doc.error);
    }
    expect(doc.site.profile.name).toBe("Alex Vale");
    expect(doc.site.background.effect).toBe("none");
    expect(doc.site.startsPaused).toBe(true);
    expect(
      doc.site.work.map(({ id, title }) => `${id} ${title ?? ""}`),
    ).toEqual(["d New", "b Book", "a Zine", "c Undated"]);
  } finally {
    removeWorkspace(dir);
  }
});

test("reports independent validation problems together", () => {
  const dir = makeWorkspace();
  try {
    const site = join(dir, "site");
    const made = writeStarter(
      site,
      {
        "content/profile.json": profile,
        "content/look.json": {
          light: { accent: "#fff", text: "#fff" },
        },
        "content/work/a.json": post,
        "content/work/b.json": post,
        "content/work/c.json": { ...post, date: "2026-05-99" },
      },
      new Map(),
    );
    expect(made.isOk()).toBe(true);
    const rows = validateSite(site, appRoot);
    const keys = rows.map(({ file, field }) => `${file} ${field}`);
    expect(keys).toEqual([
      "content/look.json light.text",
      "content/look.json light.accent",
      "content/profile.json banner.src",
      "content/profile.json avatar.src",
      "content/work/a.json pictures.0.src",
      "content/work/b.json pictures.0.src",
      "content/work/c.json date",
    ]);
  } finally {
    removeWorkspace(dir);
  }
});
