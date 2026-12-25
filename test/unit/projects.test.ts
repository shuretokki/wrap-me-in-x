import { expect, test } from "bun:test";
import type { GithubRepo } from "../../src/boundary/github";
import { chooseProjects } from "../../src/lib/content/projects";

const kite: GithubRepo = {
  name: "kite",
  html_url: "https://github.com/robin/kite",
  description: null,
  language: null,
  homepage: null,
  created_at: "2024-01-01T00:00:00Z",
  pushed_at: "2026-01-01T00:00:00Z",
  stargazers_count: 7,
  fork: false,
  archived: false,
};

test("takes six projects by stars and push time", () => {
  const repos = [
    kite,
    { ...kite, name: "newest", pushed_at: "2026-01-02T00:00:00Z" },
    { ...kite, name: "never pushed", pushed_at: null },
    { ...kite, name: "star", stargazers_count: 8 },
    { ...kite, name: "fork", fork: true, stargazers_count: 99 },
    { ...kite, name: "archived", archived: true, stargazers_count: 99 },
    ...Array.from({ length: 6 }, (_, i) => ({
      ...kite,
      name: `other-${i}`,
      stargazers_count: 0,
    })),
  ];
  expect(chooseProjects(repos).map(({ name }) => name)).toEqual([
    "star",
    "newest",
    "kite",
    "never pushed",
    "other-0",
    "other-1",
  ]);
});

test("keeps owner order and skips missing or ineligible names", () => {
  const repos = [
    kite,
    { ...kite, name: "cloud", stargazers_count: 1 },
    { ...kite, name: "fork", fork: true },
    { ...kite, name: "archived", archived: true },
  ];
  const names = [
    "cloud",
    "missing",
    "fork",
    "KITE",
    "kite",
    "archived",
  ];
  expect(chooseProjects(repos, names).map(({ name }) => name)).toEqual([
    "cloud",
    "kite",
  ]);
});
