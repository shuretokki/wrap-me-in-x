import { expect, test } from "bun:test";
import { frontCrawl } from "#service/server/front-crawl.ts";

const at = (path: string) => new URL(path, "https://studio.example");

test("lists our own public pages for search engines", async () => {
  const map = await frontCrawl(at("/sitemap.xml"), "GET")?.text();
  expect(map?.match(/<loc>[^<]+/g)).toEqual([
    "<loc>https://studio.example/",
    "<loc>https://studio.example/privacy",
  ]);
  const rules = frontCrawl(at("/robots.txt"), "GET");
  expect(rules?.headers.get("content-type")).toContain("text/plain");
  expect(await rules?.text()).toContain(
    "Sitemap: https://studio.example/sitemap.xml",
  );
});

test("answers HEAD without a body and leaves other requests", async () => {
  const head = frontCrawl(at("/robots.txt"), "HEAD");
  expect(head?.status).toBe(200);
  expect(await head?.text()).toBe("");
  expect(frontCrawl(at("/robots.txt"), "POST")).toBeUndefined();
  expect(frontCrawl(at("/studio"), "GET")).toBeUndefined();
});
