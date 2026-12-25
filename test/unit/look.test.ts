import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { lookSchema } from "../../src/lib/content/schema";
import {
  contrastProblem,
  luminance,
} from "../../src/lib/look/contrast";
import { lookStyles } from "../../src/lib/look/css";
import { shapeOf } from "../../src/lib/look/shape";
import {
  fontNames,
  fontPairs,
  palettes,
} from "../../src/studio/presets";

const theme = readFileSync("src/styles/theme.css", "utf8");
function check(look: unknown) {
  const problems: Array<string> = [];
  const css = lookStyles(lookSchema.parse(look), theme, (field, msg) =>
    problems.push(`${field}: ${msg}`),
  );
  return { css, problems };
}

const styles = (look: unknown) => check(look).css;

test("keeps our default look for an empty file", () => {
  const css = styles({});
  expect(css).toBe(
    [
      '@import "@fontsource-variable/atkinson-hyperlegible-next";',
      '@import "@fontsource-variable/pixelify-sans";',
    ].join("\n"),
  );
  expect(styles({ bodyFont: "", light: { page: "" } })).toBe(css);
});

test("changes only what a site sets", () => {
  const css = styles({
    bodyFont: "bitcount",
    light: { accent: "#8a2be2" },
  });
  expect(css).toContain("bitcount-prop-single");
  expect(css).not.toContain("atkinson");
  expect(css).toContain(
    "--color-accent: light-dark(#8a2be2, #97a5ff);",
  );
  expect(css).toContain("word-spacing: 0.18em");
  expect(css).not.toContain("--color-page");
});

test("derives quiet colours from a new page colour", () => {
  const css = styles({ light: { page: "#fff8e7" } });
  for (const token of ["raised", "line", "soft"]) {
    expect(css).toContain(`--color-${token}: light-dark(`);
  }
});

test("names a pair that is hard to read", () => {
  const { problems } = check({ light: { accent: "#ffee88" } });
  expect(problems).toHaveLength(1);
  expect(problems[0]).toMatch(
    /light accent on page is 1\.\d+:1, need 4\.5:1/,
  );
});

test("rejects unknown fonts and broken colours", () => {
  expect(lookSchema.safeParse({ bodyFont: "comic" }).success).toBe(
    false,
  );
  expect(lookSchema.safeParse({ dark: { page: "navy" } }).success).toBe(
    false,
  );
});

for (const { name, colours } of palettes) {
  test(`keeps ${name} readable on light and dark pages`, () => {
    expect(check(colours).problems).toEqual([]);
  });
}

test("chooses fonts for headings, text and buttons apart", () => {
  const css = styles({ headingFont: "hanken", buttonFont: "bitcount" });
  expect(css).toContain('--font-heading: "Hanken Grotesk Variable"');
  expect(css).toContain(
    '--font-button: "Bitcount Prop Single Variable"',
  );
  expect(css).not.toContain("--font-text");
  expect(css).not.toContain("pixelify");
});

test("checks text on light buttons", () => {
  const light = { page: "#ffffff", text: "#767676" };
  expect(check({ light }).problems).toEqual([]);
  const { problems } = check({ light, buttons: { color: "light" } });
  expect(problems[0]).toMatch(/^light\.text: .*light buttons/);
});

test("shapes buttons, menus and pictures with one choice", () => {
  const css = styles({ shape: "round" });
  expect(css).toContain("--shape: inset(0 round 999px)");
  expect(css).toContain("--shape-large: inset(0 round var(--space-4))");
  expect(css).toContain("--stepped: initial");
  expect(styles({ shape: "notched" })).not.toContain("--shape");
});

test("keeps an outline that an older site chose for buttons", () => {
  const old = { buttons: { shape: "square" } };
  expect(shapeOf(lookSchema.parse(old))).toBe("square");
  expect(styles(old)).toBe(styles({ shape: "square" }));
  expect(shapeOf(lookSchema.parse({ ...old, shape: "round" }))).toBe(
    "round",
  );
});

for (const { name, colours } of palettes) {
  test(`keeps light words on ${name} accent buttons`, () => {
    const css = styles({ ...colours, buttons: { color: "accent" } });
    const [, deep = "", paper = "", percent = ""] =
      /--button-face: light-dark\((#\w+), color-mix\(in srgb-linear, #\w+, (#\w+) (\d+)%\)\)/.exec(
        css,
      ) ?? [];
    expect(css).toContain(`--button-text: ${paper};`);
    const share = Number(percent) / 100;
    const white = luminance(paper);
    const face = luminance(deep) * (1 - share) + white * share;
    expect(contrastProblem("words", white, face)).toBeUndefined();
  });
}

test("offers every font of our schema", () => {
  const ids = fontNames.map(([id]) => id);
  for (const id of ids) {
    expect(styles({ headingFont: id, bodyFont: id })).toContain(
      "@import",
    );
  }
  expect(lookSchema.shape.headingFont.safeParse("").success).toBe(true);
  expect(new Set(fontPairs.map((el) => el.headingFont))).toEqual(
    new Set(ids),
  );
});

test("keeps words readable while somebody points at a button", () => {
  const light = { page: "#757575", text: "#000000", accent: "#ffffff" };
  const css = styles({ light, buttons: { color: "accent" } });
  expect(css).toContain("--button-edge: light-dark(#000000, #000000)");
});
