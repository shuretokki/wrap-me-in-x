import { expect, test } from "bun:test";
import type { GithubEvent } from "../../src/boundary/github-events";
import { activityRows } from "../../src/lib/content/activity";

const VISIT_MS = Date.parse("2026-05-31T12:00:00Z");

test("merges events once per UTC day and repository", () => {
  const push = {
    id: "1",
    date: "2026-05-30T12:00:00Z",
    repo: "Robin/is",
    kind: "push",
  } satisfies GithubEvent;
  const rows = activityRows(
    [
      push,
      { ...push, id: "2", repo: "robin/IS" },
      { ...push, id: "3", kind: "openPull" },
      { ...push, id: "4", kind: "mergePull" },
      { ...push, id: "5", kind: "openIssue" },
      { ...push, id: "6", kind: "closeIssue" },
      { ...push, id: "7", kind: "comment" },
      { ...push, id: "8", repo: "other/is" },
      { ...push, id: "9", date: "2026-05-31T11:00:00Z" },
      { ...push, id: "10", date: "2026-05-01T11:59:59Z" },
      { ...push, id: "11", date: "2026-05-31T12:00:01Z" },
      push,
    ],
    "robin",
    VISIT_MS,
  );
  expect(
    rows.map(({ repo, icon, text }) => [repo, icon, text]),
  ).toEqual([
    ["is", "commit", "1 push"],
    [
      "is",
      "pull",
      [
        "2 pushes",
        "1 pull request opened",
        "1 pull request merged",
        "1 issue opened",
        "1 issue closed",
        "1 comment",
      ].join(", "),
    ],
    ["other/is", "commit", "1 push"],
  ]);
});

test("reserves rows for releases and displays newest first", () => {
  const pushes = Array.from({ length: 16 }, (_, i): GithubEvent => ({
    id: `push-${i}`,
    date: "2026-05-30T12:00:00Z",
    repo: `robin/project-${i}`,
    kind: "push",
  }));
  const url = "https://github.com/robin/is/releases/tag/v1";
  const rows = activityRows(
    [
      ...pushes,
      {
        id: "release",
        date: "2026-05-01T12:00:00Z",
        repo: "robin/is",
        kind: "release",
        tag: "v1",
        url,
      },
    ],
    "robin",
    VISIT_MS,
  );
  expect(rows).toHaveLength(15);
  expect(rows[0]).toMatchObject({
    repo: "project-0",
    text: "1 push",
    url: "https://github.com/robin/project-0",
  });
  expect(rows.at(-1)).toMatchObject({
    repo: "is",
    text: "Released v1",
    url,
  });
  expect(activityRows([], "robin", VISIT_MS)).toEqual([]);
});
