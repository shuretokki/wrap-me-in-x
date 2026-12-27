import { describe, expect, mock, test } from "bun:test";
import {
  pagesMissingCopy,
  studioErrorCopy,
} from "#lib/components/missing-copy.ts";
import { studioRootRedirect } from "#service/front.ts";
import { missingShell } from "#service/missing-shell.ts";
import {
  leadToReport,
  sendOwnPicture,
  serveVisitor,
} from "#service/server/visitors.ts";

const ORIGIN = "https://pages.example";
const POLICY = "connect-src 'self' https://api.github.com";
const bodyOf = (text: string) => new Blob([text]).stream();
const renderMissingPage = () => `<h1>${pagesMissingCopy.title}</h1>`;

function source(files: Record<string, string>, usage?: string) {
  return {
    renderMissingPage,
    files: {
      get: (key: string) => {
        const text = files[key];
        return Promise.resolve(
          text === undefined
            ? null
            : {
                body: bodyOf(text),
                customMetadata:
                  usage === undefined
                    ? { policy: POLICY }
                    : { policy: POLICY, usage },
                httpMetadata: { contentType: "image/webp" },
              },
        );
      },
      head: (key: string) =>
        Promise.resolve(
          files[key] === undefined ? null : { customMetadata: {} },
        ),
    },
    findPage: (address: string) =>
      Promise.resolve(
        address === "robin"
          ? { id: "site", published: "page", userId: "owner" }
          : address === "hidden"
            ? { id: "other", published: null, userId: "other" }
            : undefined,
      ),
    isPublic: (name: string) => Promise.resolve(name !== "draft.webp"),
    readGithub: () => Promise.resolve({ state: "none" } as const),
    onVisit: mock<(id: string) => void>(),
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

test("ignores old training metadata on pages and threads", async () => {
  const src = source(
    {
      "page.html": "Profile",
      "page/Ab.html": "Thread",
      "page/about.txt": "Summary",
    },
    "train-ai=y",
  );
  const headers = {
    "user-agent":
      "Mozilla/5.0 (Windows NT 6.1) AppleWebKit/537.36 " +
      "(KHTML, like Gecko) Chrome/41.0.2228.0 Safari/537.36",
  };
  const cases: Array<[string, string, number, string | null]> = [
    ["/robin", "GET", 200, "train-ai=n"],
    ["/robin/print-Ab", "GET", 200, "train-ai=n"],
    ["/robin", "HEAD", 200, "train-ai=n"],
    ["/robin/about.txt", "GET", 200, "train-ai=y"],
    ["/robin/missing-XY", "GET", 404, null],
  ];
  for (const [path, method, status, usage] of cases) {
    const res = await serveVisitor(
      new Request(`${ORIGIN}${path}`, { method, headers }),
      src,
    );
    expect(res.status).toBe(status);
    expect(res.headers.get("content-usage")).toBe(usage);
    expect(src.onVisit.mock.calls).toEqual(
      method === "GET" && usage === "train-ai=n" ? [["site"]] : [],
    );
    src.onVisit.mockClear();
  }
});

test.each(["GET", "HEAD"])(
  "serves a public summary by %s",
  async (verb) => {
    const text = "Robin\n\nMakes boats.\n";
    const files = { "page/about.txt": text };
    const res = await visit("/robin/about.txt", files, verb);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(
      "public, max-age=3600",
    );
    expect(res.headers.get("content-type")).toBe(
      "text/plain; charset=utf-8",
    );
    expect(res.headers.get("content-usage")).toBe("train-ai=y");
    expect(await res.text()).toBe(verb === "HEAD" ? "" : text);
  },
);

test.each(["/hidden/about.txt", "/nobody/about.txt"])(
  "hides a summary at %s without a published page",
  async (path) => {
    const res = await visit(path, { "page/about.txt": "Robin" });
    expect(res.status).toBe(404);
  },
);

test.each(["GET", "HEAD"])(
  "answers 404 by %s for an older release without a summary",
  async (verb) => {
    const files = { "page.html": "Robin" };
    const res = await visit("/robin/about.txt", files, verb);
    expect(res.status).toBe(404);
  },
);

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
  expect(res.headers.get("content-type")).toBe("text/plain");
  expect(await res.text()).toBe("Nobody has a page here.");
});

test.each(["/never-here", "/hidden", "/robin", "/robin/about.txt"])(
  "gives missing documents at %s identical words and headers",
  async (path) => {
    const req = new Request(`${ORIGIN}${path}`, {
      headers: { "sec-fetch-dest": "document" },
    });
    const res = await serveVisitor(req, source({}));
    expect(res.status).toBe(404);
    expect(await res.text()).toBe("<h1>Nobody is here.</h1>");
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("vary")).toBe("Sec-Fetch-Dest, Accept");
    expect(res.headers.get("content-security-policy")).toBe(
      "default-src 'none'; style-src 'self'; img-src 'self'; " +
        "font-src 'self'; " +
        "base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    );
  },
);

test.each([
  { address: undefined, dst: "/studio" },
  { address: null, dst: "/studio" },
  { address: "robin", dst: "/home" },
])("routes Studio front address to $dst", ({ address: addr, dst }) => {
  const res = studioRootRedirect(addr);
  expect(res.status).toBe(302);
  expect(res.headers.get("cache-control")).toBe("private, no-store");
  expect(res.headers.get("location")).toBe(dst);
});

test("wraps a missing page without scripts or inline styles", () => {
  const html = missingShell("Nobody is here.", "<main>Hi</main>");
  expect(html).toContain("<title>Nobody is here.</title>");
  expect(html).toContain("<main>Hi</main>");
  expect(html).not.toMatch(/<script|style=/);
});

test("uses public copy for Studio 404s and server failures", () => {
  expect(studioErrorCopy(404)).toEqual({
    retry: false,
    title: "Nothing in here.",
    message: "This address is empty. It may have moved.",
    action: "Go home",
  });
  expect(studioErrorCopy(503)).toEqual({
    retry: true,
    title: "Something broke on our side.",
    message: undefined,
    action: "Try again",
  });
});

test.each(["GET", "HEAD"])(
  "negotiates HTML by Accept on %s",
  async (verb) => {
    const req = new Request(`${ORIGIN}/never-here`, {
      method: verb,
      headers: { accept: "application/json, Text/HTML; charset=utf-8" },
    });
    const res = await serveVisitor(req, source({}));
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(await res.text()).toBe(
      verb === "HEAD" ? "" : "<h1>Nobody is here.</h1>",
    );
  },
);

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

test("hides a picture that no live page shows", async () => {
  const files = { "media/draft.webp": "file" };
  expect((await visit("/media/draft.webp", files)).status).toBe(404);
});

test("sends a draft picture to its owner only", async () => {
  const { files } = source({ "media/draft.webp": "file" });
  const res = await sendOwnPicture("draft.webp", files, true);
  expect(await res.text()).toBe("file");
  expect(res.headers.get("cache-control")).toBe("private, no-store");
  const other = await sendOwnPicture("draft.webp", files, false);
  expect(other.status).toBe(404);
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

describe("report address", () => {
  const app = "https://studio.example";

  test.each(["/robin/report", "/Robin/report/"])(
    "%s leads to a filled form",
    (path) => {
      const res = leadToReport(path, app);
      expect(res?.status).toBe(302);
      expect(res?.headers.get("location")).toBe(
        `${app}/report?page=robin`,
      );
    },
  );

  test.each([
    "/robin",
    "/report",
    "/robin/my-report-a1",
    "/a/b/report",
  ])("%s stays a normal path", (path) => {
    expect(leadToReport(path, app)).toBeUndefined();
  });
});
