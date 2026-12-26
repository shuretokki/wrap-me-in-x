import { expect, test } from "bun:test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { unzipSync } from "fflate";
import { imageDimensionsFromData } from "image-dimensions";
import {
  makeWorkspace,
  removeWorkspace,
} from "#boundary/site-output.ts";
import type { SiteDocuments } from "#lib/content/site.ts";
import { zipSite } from "#studio/site-zip.ts";
import { loadSite } from "#tools/site/load.ts";
import { validateSite } from "#tools/site/validate.ts";

const ROOT = resolve(import.meta.dirname, "../..");

test("exports a valid site folder with distinct media", async () => {
  const src = "/media/avatar.webp";
  const bytes = readFileSync(join(ROOT, `static${src}`));
  const size = imageDimensionsFromData(bytes);
  if (size === undefined) {
    throw new Error("Missing fixture dimensions");
  }
  const { width, height } = size;
  const pic = { src, width, height };
  const step = { ...pic, src: "/media/step.webp" };
  const docs: SiteDocuments = {
    profile: {
      name: "Robin",
      handle: "robin",
      bio: "Paints boats.",
      banner: pic,
      avatar: pic,
      footer: { art: "image", image: pic },
    },
    look: { background: { effect: "none", image: pic } },
    work: [
      {
        id: "boats",
        title: "Boats",
        pictures: [pic],
        links: [],
        credits: [],
        steps: [{ pictures: [step] }],
      },
      {
        id: "con",
        title: "Trains",
        pictures: [],
        links: [],
        credits: [],
      },
    ],
  };
  const paths: Array<string> = [];
  const zip = await zipSite(docs, (path) => {
    paths.push(path);
    return Promise.resolve(Uint8Array.from(bytes).buffer);
  });
  if (zip.isErr()) {
    throw new Error(zip.error);
  }
  expect(paths).toEqual([src, step.src]);
  const buf = await zip.value.arrayBuffer();
  const files = unzipSync(new Uint8Array(buf));
  expect(Object.keys(files)).toEqual([
    "content/profile.json",
    "content/look.json",
    "content/work/boats.json",
    "content/work/_con.json",
    `static${src}`,
    `static${step.src}`,
  ]);
  const dir = makeWorkspace();
  try {
    for (const [name, data] of Object.entries(files)) {
      const path = join(dir, name);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, data);
    }
    expect(validateSite(dir, ROOT)).toEqual([]);
    expect(loadSite(dir)).toHaveProperty("docs.work.length", 2);
  } finally {
    removeWorkspace(dir, true);
  }
});

test("explains a download that lacks a picture", async () => {
  const pic = { src: "/media/gone.webp", width: 1, height: 1 };
  const docs: SiteDocuments = {
    profile: {
      name: "Robin",
      handle: "robin",
      bio: "Paints boats.",
      banner: pic,
      avatar: pic,
    },
    look: {},
    work: [],
  };
  const zip = await zipSite(docs, () =>
    Promise.reject(new Error("gone")),
  );
  expect(zip.isErr() && zip.error).toContain("could not be downloaded");
});
