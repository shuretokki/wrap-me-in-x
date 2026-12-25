import { expect, test } from "bun:test";
import { postName } from "#lib/content/post-name.ts";
import { workSchema } from "#lib/content/schema.ts";
import { EMPTY_POST } from "#lib/content/work-fields.ts";
import { stepPost } from "#lib/content/work-order.ts";

const picture = { src: "/media/before.webp", width: 480, height: 320 };

test("gives a step its parent post's picture effect", () => {
  const post = workSchema.parse({ title: "Thread", shows: "original" });
  const step = { title: "First", text: "A step", pictures: [picture] };
  expect(stepPost({ ...post, id: "thread" }, step, 0)).toEqual({
    ...step,
    id: "thread-step-1",
    shows: "original",
    links: [],
    credits: [],
  });
});

test("checks thread step content and limits", () => {
  const pictures = Array.from({ length: 4 }, () => picture);
  const step = { text: " A step ", pictures };
  const post = {
    title: "Post",
    steps: Array.from({ length: 12 }, () => step),
  };
  expect(workSchema.parse(post).steps?.[0]?.text).toBe("A step");
  for (const steps of [
    [...post.steps, step],
    [{ ...step, pictures: [...pictures, picture] }],
    [{ title: "Only a title", text: "   ", pictures: [] }],
  ]) {
    expect(workSchema.safeParse({ ...post, steps }).success).toBe(
      false,
    );
  }
});

test("names a post from its title, opening words, or default", () => {
  expect(postName({ title: " A note ", text: "Words" })).toBe("A note");
  expect(postName({ text: "One\n\tline" })).toBe("One line");
  expect(
    postName({
      text: "What I learned from a month of painting with watercolours",
    }),
  ).toBe("What I learned from a month of painting…");
  expect(postName({ text: " \n " })).toBe("Post");
  expect(postName()).toBe("Post");
});

test("accepts any one of four content fields", () => {
  for (const post of [
    { title: "Poster" },
    { text: "A note" },
    { pictures: [picture] },
    { player: "https://vimeo.com/123456" },
  ]) {
    expect(workSchema.safeParse(post).success).toBe(true);
  }
  const empty = workSchema.safeParse({
    title: " ",
    text: " ",
    links: [{ url: "https://example.com" }],
  });
  expect(empty.error?.issues).toMatchObject([
    { path: ["title"], message: EMPTY_POST },
  ]);
});

test("accepts a comparison flag regardless of picture count", () => {
  const title = "Poster";
  for (const length of [0, 1, 2, 3]) {
    const pictures = Array.from({ length }, () => picture);
    const post = workSchema.parse({ title, compare: true, pictures });
    expect(post.compare).toBe(true);
    expect(post.pictures).toHaveLength(length);
  }
  expect(workSchema.safeParse({ title, compare: "true" }).success).toBe(
    false,
  );
  expect(workSchema.safeParse({ title, kind: "note" }).success).toBe(
    false,
  );
});
