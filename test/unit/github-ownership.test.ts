import { expect, test } from "bun:test";
import content from "../../content/profile.json";
import { draftGithub, ownGithub } from "../../src/lib/content/github";
import { profileSchema } from "../../src/lib/content/schema";
import { calendarAddress } from "../../src/service/visitor-github";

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
