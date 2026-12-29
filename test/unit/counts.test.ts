import { afterAll, afterEach, expect, spyOn, test } from "bun:test";
import { githubUrl } from "#boundary/github-request.ts";
import {
  readGithubProjects,
  readGithubRepos,
} from "#boundary/github.ts";
import type { GithubRepo } from "#boundary/github.ts";
import { withStars } from "#lib/content/counts.ts";
import { updateProfile } from "#lib/content/older-profile.ts";
import { profileSchema } from "#lib/content/schema.ts";
import type { Site } from "#lib/content/schema.ts";

const account = { public_repos: 100 };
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
afterAll(() => net.mockRestore());
afterEach(() => net.mockReset());

function answer(user: Response, repos: Response) {
  net.mockResolvedValueOnce(user).mockResolvedValueOnce(repos);
}

test("gives stars only to work with a listed repository", async () => {
  net.mockResolvedValueOnce(Response.json([kite]));
  const res = await readGithubRepos("robin");
  const live = withStars(site, res._unsafeUnwrap().repos);
  expect(live.profile).toEqual(profile);
  expect(live.work.map((el) => el.stars)).toEqual([12, undefined]);
});

test.each([
  ["a used up limit", Response.json({}, { status: 403 }), "unexpected"],
  [
    "a changed answer",
    Response.json({ public_repos: -1 }),
    "unexpected",
  ],
  ["broken JSON", new Response("<html>"), "SyntaxError"],
])("reports %s", async (name, reply, msg) => {
  answer(reply, Response.json([]));
  const res = await readGithubProjects(name.replaceAll(" ", "-"));
  expect(res._unsafeUnwrapErr()).toContain(msg);
});

test("reports a refused repository list beside a good account", async () => {
  answer(Response.json(account), Response.json({}, { status: 403 }));
  const res = await readGithubProjects("refused-repos");
  expect(res._unsafeUnwrapErr()).toContain("unexpected");
});

test("reports a lost connection", async () => {
  net.mockRejectedValue(new TypeError("offline"));
  const res = await readGithubRepos("lost-connection");
  expect(res._unsafeUnwrapErr()).toContain("offline");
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
  const [res, page] = await Promise.all([
    readGithubProjects("one-page"),
    readGithubRepos("One-Page"),
  ]);
  expect(res._unsafeUnwrap()).toEqual([
    account,
    { repos, limited: true },
  ]);
  expect(page._unsafeUnwrap()).toEqual({ repos, limited: true });
  expect(net).toHaveBeenCalledTimes(2);
  expect(net).toHaveBeenCalledWith(
    "https://api.github.com/users/one-page/repos?per_page=100&sort=pushed&type=owner",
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

test("keeps only a draft's post count choice and preserves other edits", () => {
  const draft = { ...profile, bio: "", followers: 2, following: 1 };
  const edits = { ...profile, bio: "" };
  expect(
    updateProfile({ ...draft, numbers: ["stars", "posts"] }),
  ).toEqual({ ...edits, showPosts: true });
  expect(updateProfile({ ...draft, numbers: ["stars"] })).toEqual(
    edits,
  );
  expect(
    updateProfile({ ...draft, numbers: ["posts"], showPosts: false }),
  ).toEqual({ ...edits, showPosts: false });
});

test("links an account without letting its name change this path", () => {
  expect(githubUrl("robin")).toBe("https://github.com/robin");
  expect(githubUrl("robin/a?b#c")).toBe(
    "https://github.com/robin/a%3Fb%23c",
  );
});
