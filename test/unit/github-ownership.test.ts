import { expect, test } from "bun:test";
import content from "#content/profile.json";
import { draftGithub, ownGithub } from "#lib/content/github.ts";
import { profileSchema } from "#lib/content/schema.ts";
import { calendarAddress } from "#service/visitor-github.ts";

test("keeps GitHub settings only for a matching verified login", () => {
  const base = profileSchema.parse(content);
  const profile = {
    ...base,
    github: "Robin",
    githubTab: { shown: true },
  };
  expect(ownGithub(profile, "robin")).toBe(profile);
  expect(draftGithub(profile, { state: "unavailable" })).toBe(profile);
  expect(draftGithub(profile, { state: "known", login: "robin" })).toBe(
    profile,
  );
  expect(
    draftGithub(profile, { state: "none" }).github,
  ).toBeUndefined();
  expect(ownGithub(base, "finch")).toBe(base);
  for (const login of [undefined, "finch"]) {
    const clean = ownGithub(profile, login);
    expect(clean.github).toBeUndefined();
    expect(clean.githubTab).toBeUndefined();
    expect(clean.bio).toBe(base.bio);
  }
});

test("disconnect clears GitHub settings and chosen projects", () => {
  const base = profileSchema.parse(content);
  const draft = {
    ...base,
    github: "Robin",
    githubTab: { shown: true, projects: ["small-boats"] },
  };
  const clean = ownGithub(draft);
  expect(clean).not.toHaveProperty("github");
  expect(clean).not.toHaveProperty("githubTab");
  expect(clean.bio).toBe(base.bio);
  expect(draft.githubTab.projects).toEqual(["small-boats"]);
});

test("matches only a visitor calendar path", () => {
  expect(calendarAddress("/robin/github.json")).toBe("robin");
  for (const path of [
    "/github.json",
    "/Robin/github.json",
    "/a/b/github.json",
    "/robin/github.json/",
    "/robin/githubXjson",
    "/api/github",
  ]) {
    expect(calendarAddress(path)).toBeUndefined();
  }
});
