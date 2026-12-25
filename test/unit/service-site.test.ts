import { expect, test } from "bun:test";
import { checkSite, picturesOf } from "../../src/service/site-draft.ts";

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
