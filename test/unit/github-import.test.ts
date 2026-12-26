import { expect, test } from "bun:test";
import type { GithubRepo } from "#boundary/github.ts";
import { notesOf, postFrom } from "#studio/github-import.ts";

const repository = {
  name: "finch",
  html_url: "https://github.com/Robin/finch",
  homepage: "https://example.com/finch",
  description: " Built for a small screen. ",
  language: " TypeScript ",
  stargazers_count: 1,
  created_at: "2024-04-05T00:00:00Z",
  pushed_at: null,
  fork: false,
  archived: false,
} satisfies GithubRepo;

test("lists an optional description and a star count", () => {
  expect(notesOf(repository)).toEqual([
    repository.description,
    "1 star",
  ]);
  expect(
    notesOf({ ...repository, description: "", stargazers_count: 1200 }),
  ).toEqual(["1,200 stars"]);
  expect(notesOf({ ...repository, description: null })).toEqual([
    "1 star",
  ]);
});

test("starts a distinct post with repository details", () => {
  const post = postFrom(repository);
  expect(post).toEqual({
    id: expect.any(String),
    title: "finch",
    text: "Built for a small screen.",
    date: "2024-04",
    links: [{ url: repository.homepage }, { url: repository.html_url }],
    credits: [{ label: "Tools", value: "TypeScript" }],
    pictures: [],
  });
  expect(postFrom(repository).id).not.toBe(post.id);
});

test("leaves out insecure homepages and blank details", () => {
  const post = postFrom({
    ...repository,
    homepage: "http://example.com",
    description: " ",
    language: null,
  });
  expect(post.links).toEqual([{ url: repository.html_url }]);
  expect(post.text).toBeUndefined();
  expect(post.credits).toEqual([]);
});
