// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { ICON_NAMES } from "../../src/lib/icons/names.ts";

const ROOT = new URL("../../", import.meta.url);
const require = createRequire(import.meta.url);
const sets = JSON.parse(
  readFileSync(new URL("tools/icons/packs.json", ROOT), "utf8"),
);
// a page draws these as they are, which leaves links and scripts out.
const TAGS = new Set(["path", "circle", "rect"]);
const DRAWS =
  /^(?:d|cx|cy|r|rx|ry|x|y|width|height|fill|stroke(?:-\w+)*)$/;

const readPack = (name) => require(`@iconify-json/${name}/icons.json`);
const brands = readPack("simple-icons");

function readAttributes(text) {
  const pairs = [...text.matchAll(/([\w-]+)="([^"]*)"/g)];
  return Object.fromEntries(pairs.map(([, key, val]) => [key, val]));
}

// packs nest shapes in groups, whose settings each shape then takes.
function readShapes(body) {
  const groups = [{}];
  const shapes = [];
  for (const [, close, tag, text, own] of body.matchAll(
    /<(\/?)([a-z]+)([^>]*?)(\/?)>/gi,
  )) {
    if (close !== "") {
      groups.pop();
      continue;
    }
    const attrs = { ...groups.at(-1), ...readAttributes(text) };
    if (tag === "g") {
      groups.push(attrs);
    } else if (
      own === "" ||
      !TAGS.has(tag) ||
      !Object.keys(attrs).every((key) => DRAWS.test(key))
    ) {
      throw new Error(`Cannot read <${tag}> in ${body}`);
    } else {
      shapes.push({ tag, attrs });
    }
  }
  return shapes;
}

function find(pack, name) {
  const { icons, aliases = {} } = pack;
  const icon = icons[name] ?? icons[aliases[name]?.parent];
  if (icon === undefined) {
    throw new Error(`${pack.prefix} has no icon named ${name}`);
  }
  const wide = icon.width ?? pack.width ?? pack.height;
  return { size: wide, shapes: readShapes(icon.body) };
}

for (const [set, { pack, icons, missing = [] }] of Object.entries(
  sets,
)) {
  const own = readPack(pack);
  const all = ICON_NAMES.map((name) => {
    const icon = missing.includes(name)
      ? find(brands, name)
      : find(own, icons[name] ?? name);
    return [name, icon];
  });
  const text = JSON.stringify(Object.fromEntries(all), null, 2);
  writeFileSync(
    new URL(`src/lib/icons/${set}.json`, ROOT),
    `${text}\n`,
  );
}

const glyphs = JSON.parse(
  readFileSync(new URL("tools/icons/studio.json", ROOT), "utf8"),
);
const hugeicons = readPack("hugeicons");
const drawn = Object.entries(glyphs).map(([name, icon]) => [
  name,
  find(hugeicons, icon).shapes,
]);
writeFileSync(
  new URL("src/studio/glyphs.json", ROOT),
  `${JSON.stringify(Object.fromEntries(drawn), null, 2)}\n`,
);
