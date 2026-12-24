import { afterEach, expect, spyOn, test } from "bun:test";
import { readGithubCounts } from "../../src/boundary/github";
import {
  profileNumbers,
  withCounts,
} from "../../src/lib/content/counts";
import { profileSchema } from "../../src/lib/content/schema";
import type { Site } from "../../src/lib/content/schema";

const account = { followers: 40, following: 5 };
const picture = {
  src: "/media/a.webp",
  alt: "Art",
  width: 1,
  height: 1,
};
const project = {
  name: "kite",
  date: "2026-01-02",
  text: "Flies.",
  madeWith: "Paper",
  stars: 1,
  url: "https://github.com/robin/Kite/?tab=readme-ov-file",
  picture,
};
const profile = {
  name: "Robin",
  handle: "robin",
  bio: "Makes things.",
  location: "Earth",
  url: "https://github.com/robin",
  since: "Here since 2026",
  following: 1,
  followers: 2,
  banner: picture,
  avatar: picture,
};
const site: Site = {
  background: "plain",
  topBar: "name",
  startsPaused: false,
  profile,
  projects: [
    project,
    { ...project, url: "https://example.com/elsewhere", stars: 9 },
  ],
};

const net = spyOn(globalThis, "fetch");
afterEach(() => net.mockReset());

function answer(user: Response, repos: Response) {
  net.mockResolvedValueOnce(user).mockResolvedValueOnce(repos);
}

test("shows newer counts and keeps stars GitHub did not list", async () => {
  const repos = [
    {
      html_url: "https://github.com/Robin/kite",
      stargazers_count: 12,
    },
  ];
  answer(Response.json(account), Response.json(repos));
  const res = await readGithubCounts("robin");
  const live = withCounts(site, res._unsafeUnwrap());
  expect(live.profile).toEqual({ ...profile, ...account });
  expect(live.projects.map((el) => el.stars)).toEqual([12, 9]);
});

test.each([
  ["a used up limit", Response.json({}, { status: 403 }), "unexpected"],
  ["a changed answer", Response.json({ followers: -1 }), "unexpected"],
  ["broken JSON", new Response("<html>"), "SyntaxError"],
])("reports %s", async (_name, res, msg) => {
  answer(res, Response.json([]));
  const counts = await readGithubCounts("robin");
  expect(counts._unsafeUnwrapErr()).toContain(msg);
});

test("reports a refused repository list beside a good account", async () => {
  answer(Response.json(account), Response.json({}, { status: 403 }));
  const counts = await readGithubCounts("robin");
  expect(counts._unsafeUnwrapErr()).toContain("unexpected");
});

test("reports a lost connection", async () => {
  net.mockRejectedValue(new TypeError("offline"));
  const counts = await readGithubCounts("robin");
  expect(counts._unsafeUnwrapErr()).toContain("offline");
});

function check(github: string) {
  return profileSchema.safeParse({ ...profile, github }).success;
}

test("accepts a GitHub user name and rejects a URL", () => {
  expect(check("robin-example")).toBe(true);
  expect(check("")).toBe(true);
  expect(check("https://github.com/robin")).toBe(false);
  expect(check("robin/../orgs")).toBe(false);
});

function shown(numbers?: Site["profile"]["numbers"]) {
  const row = profileNumbers({
    ...site,
    profile: { ...profile, numbers },
  });
  return row.map(({ label, val }) => `${val} ${label}`);
}

test("shows chosen numbers in their order", () => {
  expect(shown()).toEqual(["1 Following", "2 Followers"]);
  expect(shown(["stars", "projects"])).toEqual([
    "10 Stars",
    "2 Projects",
  ]);
  expect(shown([])).toEqual([]);
});

test("leaves out a number that nobody gave", () => {
  const { followers: _, ...rest } = profile;
  const row = profileNumbers({ ...site, profile: rest });
  expect(row.map(({ label }) => label)).toEqual(["Following"]);
});
