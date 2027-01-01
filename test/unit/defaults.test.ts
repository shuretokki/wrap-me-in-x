import { expect, test } from "bun:test";
import profile from "#content/profile.json";
import {
  lookSchema,
  profileSchema,
  workSchema,
} from "#lib/content/schema.ts";
import { FOOTER_WORDS, toSite } from "#lib/content/site.ts";
import { blank } from "#studio/blank.ts";
import { checkDraft } from "#studio/check.ts";

const image = { src: "/media/a.webp", width: 8, height: 3 };

function docs(footer: unknown) {
  const doc = profileSchema.parse({ ...profile, footer });
  return { look: {}, profile: doc, work: [] };
}
test("keeps hidden posts in a draft and restores their order", () => {
  const first = { id: "a", ...workSchema.parse({ title: "A" }) };
  const middle = { ...first, id: "b", hidden: true, pictures: [image] };
  const last = { ...first, id: "c" };
  const draft = { ...docs(undefined), work: [first, middle, last] };
  expect(toSite(draft).work.map((post) => post.id)).toEqual(["a", "c"]);
  middle.hidden = false;
  const shown = toSite(draft).work;
  expect(shown.map((post) => post.id)).toEqual(["a", "b", "c"]);
  expect(shown[1]?.pictures[0]?.src).toBe(image.src);
});

const footer = (own: unknown) => toSite(docs(own)).footer;

test("reserves only a configured Privacy link for Settings", () => {
  const doc = docs(undefined);
  const url = "https://example.com/privacy";
  const links = [
    { url },
    { label: "Privacy", url: "https://example.com/project" },
  ];
  doc.profile.links = links;
  expect(toSite(doc).privacy).toBeUndefined();
  doc.profile.links = [{ label: "Privacy", url }, ...links];
  const site = toSite(doc);
  expect(site.privacy).toBe(url);
  expect(site.profile.links).toEqual(links);
  expect(doc.profile.links).toHaveLength(3);
});

test("fills in a footer, or leaves it out", () => {
  expect(footer(undefined)).toMatchObject({
    ...FOOTER_WORDS,
    image: "default",
    layout: "standard",
  });
  expect(footer({ title: "", text: "Bye." })).toMatchObject({
    title: "",
    text: "Bye.",
  });
  expect(footer({ hidden: true })).toBeUndefined();
});

test("shows a footer picture only when a site chose one", () => {
  expect(footer({ art: "image", image })?.image).toEqual(image);
  expect(footer({ art: "image" })?.image).toBe("none");
  expect(footer({ art: "none", image })?.image).toBe("none");
});

test("checks footer words but not a draft picture", () => {
  const own = docs({ art: "image", image });
  own.profile.footer = {
    title: "a".repeat(81),
    image: { ...image, src: "data:image/webp;base64,AA" },
  };
  expect([...checkDraft(own).problems.keys()]).toEqual([
    "profile.footer.title",
  ]);
});

test("draws noise and square pixels unless a site chooses", () => {
  const { background, pictures } = toSite(docs(undefined));
  expect(background.shader).toBe("noise");
  expect(pictures.pattern).toBe("squares");
  const site = toSite({
    ...docs(undefined),
    look: {
      background: { shader: "waves" },
      pictures: { pattern: "dots" },
    },
  });
  expect(site.background.shader).toBe("waves");
  expect(site.pictures.pattern).toBe("dots");
});

test("says what a post still needs", () => {
  const post = { id: "a", links: [], credits: [] };
  const work = [
    { ...post, pictures: [blank] },
    { ...post, pictures: [image] },
    { ...post, text: "Hi.", date: "soon", pictures: [] },
    { ...post, title: "A", pictures: [] },
  ];
  const { problems } = checkDraft({ ...docs(undefined), work });
  expect([...problems.keys()]).toEqual(["work.0.title", "work.2.date"]);
});

test("warns about colours that are hard to read", () => {
  const look = { light: { text: "#eee" } };
  const { problems } = checkDraft({ ...docs(undefined), look });
  expect(problems.get("look.light.text")).toMatch(/darker one/);
});

test("shows studio limits and says when a step needs content", () => {
  const step = { title: "Result", pictures: [] };
  const full = { pictures: Array.from({ length: 5 }, () => image) };
  const work = Array.from({ length: 21 }, (_, i) => ({
    id: String(i),
    title: "Print",
    pictures: [],
    links: [],
    credits: [],
    steps:
      i === 0
        ? [step, ...Array.from({ length: 12 }, () => full)]
        : [full],
  }));
  const { problems } = checkDraft({ ...docs(undefined), work });
  expect(problems.get("work.0.steps.0.text")).toMatch(
    /Add text or a picture/,
  );
  expect(problems.get("work.0.steps.1.pictures")).toMatch(
    /up to 4 pictures/,
  );
  expect(problems.get("work.0.steps")).toMatch(/up to 12 steps/);
  expect(problems.get("work.20.steps")).toMatch(/up to 20 posts/i);
});

test("draws one picture in its own way", () => {
  const look = {
    pictures: { shows: "original" as const },
    banner: "dots" as const,
    avatar: "original" as const,
  };
  const site = toSite({ ...docs(undefined), look });
  expect(site.banner).toMatchObject({
    effect: "shader",
    pattern: "dots",
    shows: "shader",
  });
  expect(site.avatar.effect).toBe("none");
  expect(site.footer?.effect).toEqual(site.pictures);
});

test("loads a look that names a shader we removed", () => {
  const look = lookSchema.parse({ background: { shader: "smoke" } });
  const site = toSite({ ...docs(undefined), look });
  expect(site.background.shader).toBe("noise");
});
