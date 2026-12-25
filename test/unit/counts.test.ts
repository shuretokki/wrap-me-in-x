import { afterEach, expect, spyOn, test } from "bun:test";
import {
  readGithubCounts,
  readGithubRepos,
} from "../../src/boundary/github";
import { githubAccountUrl } from "../../src/boundary/github-request";
import type { GithubRepo } from "../../src/boundary/github";
import {
  profileNumbers,
  withCounts,
} from "../../src/lib/content/counts";
import { profileSchema } from "../../src/lib/content/schema";
import type { Site } from "../../src/lib/content/schema";

const account = { followers: 40, following: 5 };
const kite: GithubRepo = {
  name: "kite",
  html_url: "https://github.com/Robin/kite",
  stargazers_count: 12,
  description: null,
  language: null,
  homepage: null,
  created_at: "2024-04-01T00:00:00Z",
  pushed_at: "2026-01-01T00:00:00Z",
  fork: false,
  archived: false,
};
const picture = {
  src: "/media/a.webp",
  alt: "Art",
  width: 1,
  height: 1,
};
const entry = {
  id: "kite",
  title: "kite",
  pictures: [picture],
  links: [
    { url: "https://github.com/someone/else" },
    { url: "https://github.com/robin/Kite/?tab=readme-ov-file" },
  ],
  credits: [],
};
const profile = {
  name: "Robin",
  handle: "robin",
  bio: "Makes things.",
  location: "Earth",
  links: [{ url: "https://github.com/robin" }],
  since: "Here since 2026",
  following: 1,
  followers: 2,
  banner: picture,
  avatar: picture,
};
const choice = {
  effect: "none",
  pattern: "squares",
  pixelSize: 2,
  shows: "shader",
  tap: true,
} as const;
const site: Site = {
  background: {
    effect: "none",
    pattern: "squares",
    shader: "noise",
    speed: 1,
    pixelSize: 4,
    image: undefined,
    overlay: false,
  },
  pictures: choice,
  banner: choice,
  avatar: choice,
  footer: undefined,
  topBar: "name",
  icons: "pixelarticons",
  startsPaused: false,
  profile,
  work: [
    entry,
    { ...entry, id: "poster", links: [{ url: "https://example.com" }] },
  ],
};

const net = spyOn(globalThis, "fetch");
afterEach(() => net.mockReset());

function answer(user: Response, repos: Response) {
  net.mockResolvedValueOnce(user).mockResolvedValueOnce(repos);
}

test("gives stars only to work with a listed repository", async () => {
  answer(Response.json(account), Response.json([kite]));
  const res = await readGithubCounts("robin");
  const live = withCounts(site, res._unsafeUnwrap());
  expect(live.profile).toEqual({ ...profile, ...account });
  expect(live.work.map((el) => el.stars)).toEqual([12, undefined]);
});

test.each([
  ["a used up limit", Response.json({}, { status: 403 }), "unexpected"],
  ["a changed answer", Response.json({ followers: -1 }), "unexpected"],
  ["broken JSON", new Response("<html>"), "SyntaxError"],
])("reports %s", async (name, res, msg) => {
  answer(res, Response.json([]));
  const counts = await readGithubCounts(name.replaceAll(" ", "-"));
  expect(counts._unsafeUnwrapErr()).toContain(msg);
});

test("reports a refused repository list beside a good account", async () => {
  answer(Response.json(account), Response.json({}, { status: 403 }));
  const counts = await readGithubCounts("refused-repos");
  expect(counts._unsafeUnwrapErr()).toContain("unexpected");
});

test("reports a lost connection", async () => {
  net.mockRejectedValue(new TypeError("offline"));
  const counts = await readGithubCounts("lost-connection");
  expect(counts._unsafeUnwrapErr()).toContain("offline");
});

test("shares one repository page and ignores a next link", async () => {
  const repos = Array.from({ length: 100 }, (_, i) => ({
    ...kite,
    name: `kite-${i}`,
    html_url: `${kite.html_url}-${i}`,
  }));
  answer(
    Response.json(account),
    Response.json(repos, {
      headers: { link: '<https://api.github.com/next>; rel="next"' },
    }),
  );
  const [counts, page] = await Promise.all([
    readGithubCounts("one-page"),
    readGithubRepos("One-Page"),
  ]);
  expect(counts._unsafeUnwrap().stars.size).toBe(100);
  expect(page._unsafeUnwrap()).toEqual({ repos, limited: true });
  expect(net).toHaveBeenCalledTimes(2);
  expect(net).toHaveBeenCalledWith(
    "https://api.github.com/users/one-page/repos?per_page=100&sort=pushed",
    { priority: "low" },
  );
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
  expect(shown(["stars", "posts"])).toEqual(["2 Posts"]);
  expect(shown([])).toEqual([]);
});

test("leaves out a number that nobody gave", () => {
  const { followers: _, ...rest } = profile;
  const row = profileNumbers({ ...site, profile: rest });
  expect(row.map(({ label }) => label)).toEqual(["Following"]);
});

test("links an account without letting its name change this path", () => {
  expect(githubAccountUrl("robin")).toBe("https://github.com/robin");
  expect(githubAccountUrl("../a?b")).toBe(
    "https://github.com/..%2Fa%3Fb",
  );
});
