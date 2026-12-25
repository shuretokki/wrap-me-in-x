import { expect, test } from "bun:test";
import { serveVisitor } from "#service/server/visitors.ts";

const ORIGIN = "https://pages.example";
const POLICY = "connect-src 'self' https://api.github.com";
const bodyOf = (text: string) => new Blob([text]).stream();

function source(files: Record<string, string>) {
  return {
    files: {
      get: (key: string) => {
        const text = files[key];
        return Promise.resolve(
          text === undefined
            ? null
            : {
                body: bodyOf(text),
                customMetadata: { policy: POLICY },
                httpMetadata: { contentType: "image/webp" },
              },
        );
      },
      head: () => Promise.resolve(null),
    },
    findPage: (address: string) =>
      Promise.resolve(
        address === "robin"
          ? { published: "page", userId: "owner" }
          : address === "hidden"
            ? { published: null, userId: "other" }
            : undefined,
      ),
    readGithub: () => Promise.resolve({ state: "none" } as const),
  };
}

const visit = (
  path: string,
  files: Record<string, string> = {},
  method = "GET",
) =>
  serveVisitor(
    new Request(`${ORIGIN}${path}`, { method }),
    source(files),
  );

test("sends a published page that cannot ask GitHub", async () => {
  const res = await visit("/robin", { "page.html": "<h1>Robin</h1>" });
  expect(res.status).toBe(200);
  expect(await res.text()).toBe("<h1>Robin</h1>");
  expect(res.headers.get("cache-control")).toBe("no-cache");
  expect(res.headers.get("content-usage")).toBe("train-ai=n");
  expect(res.headers.get("x-frame-options")).toBe("DENY");
  expect(res.headers.get("content-security-policy")).toBe(
    "connect-src 'self'",
  );
});

test.each([
  "/",
  "/nobody",
  "/hidden",
  "/robin",
  "/robin/more",
  "/nobody/github.json",
  "/media/lost.webp",
  "/look/pages/x/lost.css",
])("answers 404 for %s without its file", async (path) => {
  const res = await visit(path);
  expect(res.status).toBe(404);
  expect(res.headers.get("x-content-type-options")).toBe("nosniff");
});

test("sends pictures and styles that browsers keep", async () => {
  for (const [path, key, type] of [
    ["/media/a.webp", "media/a.webp", "image/webp"],
    ["/look/pages/x/a.css", "pages/x/a.css", "text/css; charset=utf-8"],
  ] as const) {
    const res = await visit(path, { [key]: "file" });
    expect(await res.text()).toBe("file");
    expect(res.headers.get("content-type")).toBe(type);
    expect(res.headers.get("cache-control")).toContain("immutable");
    expect(res.headers.get("content-security-policy")).toContain(
      "sandbox",
    );
  }
});

test("refuses to change anything for a visitor", async () => {
  const files = { "page.html": "<h1>Robin</h1>" };
  const res = await visit("/robin", files, "POST");
  expect(res.status).toBe(405);
});

test("reads a thread by key within its published release", async () => {
  const files = { "page/Ab.html": "<h1>A thread</h1>" };
  for (const path of ["/robin/old-Ab", "/robin/new-Ab"]) {
    const res = await visit(path, files);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("<h1>A thread</h1>");
  }
  expect((await visit("/hidden/old-Ab", files)).status).toBe(404);
  expect((await visit("/robin/old-Ab")).status).toBe(404);
});
