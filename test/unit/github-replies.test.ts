import { afterEach, expect, spyOn, test } from "bun:test";
import { readGithubRepos } from "../../src/boundary/github";
import { requestCalendar } from "../../src/boundary/github-calendar";
import {
  readGithubSnapshot,
  readOwnerGithub,
} from "../../src/boundary/github-snapshot";
import { GITHUB_LOGIN_HEADER } from "../../src/lib/content/calendar";

const TOKEN = "sample";
const FILE = "/robin/github.json";
const repo = {
  name: "kite",
  html_url: "https://github.com/robin/kite",
  stargazers_count: 12,
  description: null,
  language: "Go",
  homepage: null,
  created_at: "2024-04-01T00:00:00Z",
  pushed_at: null,
  fork: false,
  archived: false,
};
const event = {
  id: "one",
  date: "2026-12-01T00:00:00Z",
  repo: "robin/kite",
};
const release = {
  ...event,
  kind: "release",
  tag: "v1",
  url: "https://github.com/robin/kite/releases/v1",
};
const snapshot = {
  login: "robin",
  calendar: { total: 1, days: [1], from: "2026-12-01" },
  counts: { followers: 3, following: 2 },
  projects: { repos: [repo], limited: false },
  events: [{ ...event, kind: "push" }, release],
};
const net = spyOn(globalThis, "fetch");

function answer(doc: unknown, status = 200) {
  net.mockResolvedValueOnce(Response.json(doc, { status }));
}

afterEach(() => {
  net.mockReset();
});

test("tells a refused token from an outage", async () => {
  for (const [status, want] of [
    [401, "refused"],
    [500, "unavailable"],
  ] as const) {
    answer({}, status);
    const repos = await readGithubRepos("robin", TOKEN);
    expect(repos.isErr() && repos.error).toBe(want);
    answer({}, status);
    const cal = await requestCalendar(TOKEN);
    expect(cal.isErr() && cal.error).toBe(want);
  }
  net.mockRejectedValueOnce(new Error("offline"));
  const cal = await requestCalendar(TOKEN, "robin");
  expect(cal.isErr() && cal.error).toBe("unavailable");
});

test("leaves private projects out when a token sees them", async () => {
  const secret = {
    ...repo,
    html_url: "https://github.com/robin/secret",
    private: true,
  };
  const unmarked = {
    ...repo,
    html_url: "https://github.com/robin/unmarked",
  };
  answer([{ ...repo, private: false }, secret, unmarked]);
  const res = await readGithubRepos("robin", TOKEN);
  const { repos } = res._unsafeUnwrap();
  expect(repos.map((el) => el.html_url)).toEqual([repo.html_url]);
  const [, options] = net.mock.calls[0] ?? [];
  expect(options?.redirect).toBe("error");
});

test("reads a stored answer and tells a missing one apart", async () => {
  answer(snapshot);
  expect(await readGithubSnapshot(FILE)).toMatchObject(snapshot);
  answer({}, 404);
  expect(await readGithubSnapshot(FILE)).toBeNull();
  answer({}, 503);
  expect(await readGithubSnapshot(FILE)).toBeUndefined();
  net.mockRejectedValueOnce(new Error("offline"));
  expect(await readGithubSnapshot(FILE)).toBeUndefined();
});

test("refuses an answer with one unsafe or unknown part", async () => {
  for (const change of [
    { counts: { followers: -1, following: 2 } },
    { projects: { repos: [repo] } },
    { projects: undefined },
    { events: [{ ...release, url: "https://example.com" }] },
    { events: [{ ...event, kind: "party" }] },
    { events: [null] },
    { login: "git/hub" },
  ]) {
    answer({ ...snapshot, ...change });
    expect(await readGithubSnapshot(FILE)).toBeUndefined();
  }
});

test("asks an owner's answer for one login", async () => {
  answer(snapshot);
  expect(await readOwnerGithub("robin")).toMatchObject(snapshot);
  const [, options] = net.mock.calls[0] ?? [];
  const sent = new Headers(options?.headers);
  expect(sent.get(GITHUB_LOGIN_HEADER)).toBe("robin");
});
