import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { lookSchema } from "../../src/lib/content/schema";
import { lookStyles } from "../../tools/look/css";

const theme = readFileSync("src/styles/theme.css", "utf8");
const styles = (look: unknown) =>
  lookStyles(lookSchema.parse(look), theme);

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
    "--color-lapis: light-dark(#8a2be2, #97a5ff);",
  );
  expect(css).toContain("word-spacing: 0.18em");
  expect(css).not.toContain("--color-page");
});

test("derives quiet colours from a new page colour", () => {
  const css = styles({ light: { page: "#fff8e7" } });
  for (const token of ["raised", "line", "soft", "on-lapis"]) {
    expect(css).toContain(`--color-${token}: light-dark(`);
  }
});

test("names a pair that is hard to read", () => {
  expect(() => styles({ light: { accent: "#ffee88" } })).toThrow(
    /light accent on page is 1\.\d+:1, need 4\.5:1/,
  );
});

test("rejects unknown fonts and broken colours", () => {
  expect(
    lookSchema.safeParse({ bodyFont: "comic" }).success,
  ).toBe(false);
  expect(
    lookSchema.safeParse({ dark: { page: "navy" } }).success,
  ).toBe(false);
});
