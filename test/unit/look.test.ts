import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { lookSchema } from "../../src/lib/content/schema";
import { lookStyles } from "../../src/lib/look/css";
import { palettes } from "../../src/studio/presets";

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
  for (const token of ["raised", "line", "soft", "on-accent"]) {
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
