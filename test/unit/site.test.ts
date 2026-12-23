import { expect, test } from "bun:test";
import { join, resolve } from "node:path";
import profile from "../../content/profile.json";
import post from "../../content/projects/bookbinder.json";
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
          background: "plain",
          motion: "off",
        },
        "content/projects/a.json": { ...post, name: "Zine" },
        "content/projects/b.json": { ...post, name: "Book" },
      },
      new Map(),
    );
    expect(made.isOk()).toBe(true);
    const doc = loadSite(join(dir, "site"));
    if ("error" in doc) {
      throw new Error(doc.error);
    }
    expect(doc.site.profile.name).toBe("Alex Vale");
    expect(doc.site.background).toBe("plain");
    expect(doc.site.startsPaused).toBe(true);
    expect(doc.site.projects.map(({ name }) => name)).toEqual([
      "Book",
      "Zine",
    ]);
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
        "content/projects/a.json": post,
        "content/projects/b.json": post,
        "content/projects/c.json": { ...post, stars: -1 },
      },
      new Map(),
    );
    expect(made.isOk()).toBe(true);
    const rows = validateSite(site, appRoot);
    const keys = rows.map(
      ({ file, field }) => `${file} ${field}`,
    );
    expect(keys).toEqual([
      "content/look.json light.text",
      "content/look.json light.accent",
      "content/profile.json banner.src",
      "content/profile.json avatar.src",
      "content/projects/a.json picture.src",
      "content/projects/b.json url",
      "content/projects/b.json picture.src",
      "content/projects/c.json stars",
    ]);
  } finally {
    removeWorkspace(dir);
  }
});
