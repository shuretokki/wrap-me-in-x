import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { Glob } from "bun";
import { z } from "zod";
import { API_FILE, describeApi } from "../../tools/api/openapi";

const ROUTES = new URL("../../src/service/routes/", import.meta.url);
const described = z.object({
  paths: z.record(z.string(), z.record(z.string(), z.unknown())),
});

test("keeps our API description up to date", () => {
  // run `just describe-api` after a schema changes.
  expect(readFileSync(API_FILE, "utf8")).toBe(describeApi());
});

test("describes every route and method of our API", async () => {
  const { paths } = described.parse(JSON.parse(describeApi()));
  const found = await Promise.all(
    [
      ...new Glob("api/**/+server.ts").scanSync(
        ROUTES.pathname.replace(/^\/(?=[A-Z]:)/, ""),
      ),
    ].map(async (file) => {
      const path = `/${file.replaceAll("\\", "/")}`;
      const code = await Bun.file(new URL(`.${path}`, ROUTES)).text();
      const methods = [
        ...code.matchAll(/^export const ([A-Z]+): RequestHandler/gm),
      ].map(([, method = ""]) => method.toLowerCase());
      return [path.replace("/+server.ts", ""), methods.toSorted()];
    }),
  );
  expect(Object.fromEntries(found)).toEqual(
    Object.fromEntries(
      Object.entries(paths).map(([path, methods]) => [
        path,
        Object.keys(methods).toSorted(),
      ]),
    ),
  );
});

test("describes what our server accepts", () => {
  const doc = JSON.stringify(JSON.parse(describeApi()));
  const patterns = [
    ...doc.matchAll(/"pattern":("(?:[^"\\\\]|\\\\.)*")/g),
  ].map(
    ([, text = '""']) =>
      new RegExp(z.string().parse(JSON.parse(text)), "u"),
  );
  for (const val of ["Robin", "#C0FFEE"]) {
    expect(patterns.some((pattern) => pattern.test(val))).toBe(true);
  }
  // no pattern may hold lower case letters alone.
  expect(doc.includes("[a-z")).toBe(false);
  expect(doc.includes("webp|png")).toBe(false);
  expect(doc.includes('"required":["id"]')).toBe(true);
});
