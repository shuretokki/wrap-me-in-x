import { expect, test } from "bun:test";

const file = await Bun.file("static/_headers").text();
const rules = new Map(
  file
    .trim()
    .split(/\n\n/)
    .map((block) => {
      const [path = "", ...rows] = block.split("\n");
      return [path, rows.map((row) => row.trim())];
    }),
);

test("opquast 25, 199, 206 and 211: every answer protects visitors", () => {
  expect(rules.get("/*")).toEqual(
    expect.arrayContaining([
      "Referrer-Policy: strict-origin-when-cross-origin",
      "Strict-Transport-Security: max-age=31536000",
      "X-Content-Type-Options: nosniff",
      "X-Frame-Options: DENY",
    ]),
  );
});

test("opquast 227: browsers keep pictures and scripts", () => {
  for (const path of ["/_app/immutable/*", "/media/*"]) {
    expect(rules.get(path)?.[0]).toMatch(/^Cache-Control: public/);
  }
});

test("opquast 222 and 223: a missing page gets our own 404", async () => {
  const config = await Bun.file("wrangler.jsonc").text();
  expect(config).toContain('"not_found_handling": "404-page"');
});
