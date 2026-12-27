import { expect, mock, test } from "bun:test";
import type { GithubConnection } from "#service/server/github.ts";
import { serveVisitor } from "#service/server/visitors.ts";

const CALENDAR_URL = "https://pages.example/robin/github.json";
const calendar = { total: 1, days: [1], from: "2026-12-01" };
const project = {
  name: "nest",
  html_url: "https://github.com/Finch/nest",
  stargazers_count: 3,
  description: "A project",
  language: "TypeScript",
  pushed_at: null,
  fork: false,
  archived: false,
};
const snapshot = {
  login: "Finch",
  calendar,
  counts: { public_repos: 1 },
  projects: {
    repos: [
      {
        ...project,
        homepage: null,
        created_at: "2026-01-01T00:00Z",
      },
    ],
    limited: false,
  },
  events: [],
};
const known = {
  state: "known",
  login: "Finch",
  snapshot,
} satisfies GithubConnection;

function visitorSource(
  published: string | null,
  tab: boolean,
  state: GithubConnection,
) {
  return {
    renderMissingPage: () => "<h1>Nobody is here.</h1>",
    files: {
      get: () => Promise.resolve(null),
      head: () =>
        Promise.resolve(
          tab ? { customMetadata: { github: "Robin" } } : {},
        ),
    },
    isPublic: () => Promise.resolve(false),
    findPage: () =>
      Promise.resolve({ id: "site", published, userId: "owner" }),
    onVisit: () => undefined,
    readGithub: mock(() => Promise.resolve(state)),
  };
}

test("serves a renamed login from a published tab", async () => {
  const src = visitorSource("page", true, known);
  const res = await serveVisitor(new Request(CALENDAR_URL), src);
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("public, max-age=3600");
  const doc: unknown = await res.json();
  expect(doc).toEqual({
    ...snapshot,
    projects: { repos: [project], limited: false },
  });
  expect(src.readGithub).toHaveBeenCalledWith("owner");
  const req = new Request(CALENDAR_URL, { method: "HEAD" });
  const head = await serveVisitor(req, src);
  expect(head.status).toBe(200);
  expect(await head.text()).toBe("");
});

test("skips reads for unpublished or hidden tabs", async () => {
  const all = [
    visitorSource(null, true, known),
    visitorSource("page", false, known),
  ];
  for (const src of all) {
    const res = await serveVisitor(new Request(CALENDAR_URL), src);
    expect(res.status).toBe(404);
    expect(src.readGithub).not.toHaveBeenCalled();
  }
});

test("answers 404 without a complete snapshot", async () => {
  const states = [
    { state: "none" },
    { state: "unavailable" },
    { ...known, snapshot: undefined },
  ] satisfies Array<GithubConnection>;
  for (const state of states) {
    const src = visitorSource("page", true, state);
    const res = await serveVisitor(new Request(CALENDAR_URL), src);
    expect(res.status).toBe(404);
  }
});
