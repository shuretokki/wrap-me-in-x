import { expect, test } from "bun:test";
import { Effect } from "effect";
import { drawPages } from "#service/server/draw-pages.ts";
import { checkSite, picturesOf } from "#service/site-draft.ts";
import {
  keyFromSlug,
  threadKey,
  threadSlug,
} from "#service/thread-address.ts";

function picture(name: string) {
  return { src: `/media/${name}.webp`, width: 2, height: 1 };
}
const profile = {
  name: "Robin",
  handle: "robin",
  bio: "I make prints.",
  banner: picture("banner"),
  avatar: picture("avatar"),
  footer: { image: picture("footer") },
  cv: "/media/robin.pdf",
};
const look = { background: { image: picture("background") } };
const post = { id: "Print_1.v2-a", title: "Print" };

test("collects distinct local media and applies work defaults", () => {
  const work = [
    { ...post, pictures: [picture("post"), profile.avatar] },
  ];
  const docs = checkSite({ profile, look, work })._unsafeUnwrap();
  expect(docs.work[0]?.links).toEqual([]);
  expect(picturesOf(docs).sort()).toEqual([
    "/media/avatar.webp",
    "/media/background.webp",
    "/media/banner.webp",
    "/media/footer.webp",
    "/media/post.webp",
    "/media/robin.pdf",
  ]);
});

test("keeps an uploaded share picture with its source media", () => {
  const src = `/media/${"a".repeat(64)}.jpg`;
  const share = { src, width: 1200, height: 630 };
  const doc = {
    profile,
    look,
    work: [],
    shares: { [profile.banner.src]: share },
  };
  const docs = checkSite(doc)._unsafeUnwrap();
  expect(docs.shares).toEqual(doc.shares);
  expect(picturesOf(docs)).toEqual([
    profile.banner.src,
    profile.avatar.src,
    profile.footer.image.src,
    look.background.image.src,
    profile.cv,
    src,
  ]);
  const bad = checkSite({
    ...doc,
    shares: { [profile.banner.src]: { ...share, width: 600 } },
  });
  expect(bad._unsafeUnwrapErr()[0]).toStartWith(
    `shares.${profile.banner.src}.width:`,
  );
});

test("rejects duplicate IDs and caps messages with field paths", () => {
  const dup = checkSite({ profile, look, work: [post, post] });
  expect(dup._unsafeUnwrapErr()[0]).toStartWith("work.1.id:");
  const work = Array.from({ length: 30 }, () => ({
    ...post,
    id: "a/b",
  }));
  const msgs = checkSite({ profile, look, work })._unsafeUnwrapErr();
  expect(msgs[0]).toStartWith("work.0.id:");
  expect(msgs).toHaveLength(20);
});

test("rejects unknown fields and caps work at 100 entries", () => {
  const work = Array.from({ length: 100 }, (_, i) => ({
    ...post,
    id: String(i),
  }));
  expect(checkSite({ profile, look, work }).isOk()).toBe(true);
  work.push(post);
  expect(checkSite({ profile, look, work }).isErr()).toBe(true);
  const extra = checkSite({ profile, look, work: [], extra: true });
  expect(extra.isErr()).toBe(true);
});

test("checks step pictures, thread count and key collisions", () => {
  const steps = [{ pictures: [picture("step")] }];
  const work = Array.from({ length: 20 }, (_, i) => ({
    id: String(i),
    title: "Print",
    steps,
  }));
  const plain = { id: "plain", title: "Print", steps: [] };
  const docs = checkSite({ profile, look, work: [...work, plain] });
  expect(picturesOf(docs._unsafeUnwrap())).toContain(
    "/media/step.webp",
  );
  expect(
    checkSite({
      profile,
      look,
      work: [...work, { ...post, steps }],
    }).isErr(),
  ).toBe(true);
  const first = { ...post, id: "abcdefgh-1", steps };
  const next = { ...first, id: "abcdefgh-2" };
  const res = checkSite({ profile, look, work: [first, next] });
  expect(res._unsafeUnwrapErr()[0]).toStartWith("work.1.id:");
  const blank = [{ ...first, id: "---" }];
  expect(checkSite({ profile, look, work: blank }).isErr()).toBe(true);
});

test("keeps a hosted key after a title change", () => {
  const seed = { ...post, pictures: [], links: [], credits: [] };
  const first = { ...seed, id: "A-b", title: " Épreuve du tirage " };
  const next = { ...first, title: "新しい" };
  expect(threadSlug(first)).toBe("epreuve-du-tirage-Ab");
  expect(threadSlug(next)).toBe("post-Ab");
  expect(keyFromSlug(threadSlug(first))).toBe(threadKey(next.id));
  expect(keyFromSlug(threadSlug(next))).toBe(threadKey(first.id));
  expect(keyFromSlug("old-aaaaaaaaa")).toBeUndefined();
  expect(keyFromSlug("old-%41")).toBeUndefined();
  expect(keyFromSlug("plain")).toBeUndefined();
});

const thread = {
  ...post,
  id: "12345678-next",
  pictures: [],
  links: [],
  credits: [],
  steps: [{ text: "A step", pictures: [] }],
};
const headers = { "content-security-policy": "default-src 'self'" };

test("renders every page before a release is stored", async () => {
  const pages = await Effect.runPromise(
    drawPages("robin", [thread], (path) =>
      Promise.resolve(new Response(path, { headers })),
    ),
  );
  expect(pages).toMatchObject([
    { suffix: "", html: "/robin" },
    { suffix: "/12345678", html: "/robin/print-12345678" },
  ]);
});

test.each([500, 503, 200])(
  "stops a release when a thread answers %i without policy",
  async (code) => {
    const work = [thread, { ...thread, id: "23456789-last" }];
    const paths: Array<string> = [];
    const draw = (path: string) => {
      paths.push(path);
      return Promise.resolve(
        path === "/robin"
          ? new Response(path, { headers })
          : new Response(null, { status: code }),
      );
    };
    const res = await Effect.runPromise(
      Effect.result(drawPages("robin", work, draw)),
    );
    expect(res._tag).toBe("Failure");
    expect(paths).toEqual(["/robin", "/robin/print-12345678"]);
  },
);
