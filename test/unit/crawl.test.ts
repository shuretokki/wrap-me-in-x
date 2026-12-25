import { expect, test } from "bun:test";
import profile from "#content/profile.json";
import {
  agentNotes,
  crawlRules,
  profileJsonLd,
  sitemap,
  trainingUsage,
} from "#lib/content/crawl.ts";
import { profileSchema } from "#lib/content/schema.ts";
import { isKnownSite } from "#lib/content/site-name.ts";
import { toSite } from "#lib/content/site.ts";

test("leaves addresses out until a build knows them", () => {
  expect(crawlRules(undefined)).not.toContain("Sitemap");
  expect(sitemap(undefined)).not.toContain("<loc>");
  expect(sitemap("https://a.example")).toContain(
    "<loc>https://a.example/privacy</loc>",
  );
  expect(crawlRules("https://a.example")).toContain(
    "Sitemap: https://a.example/sitemap.xml",
  );
});

test("folder training stays off until its owner opts in", () => {
  const { aiTraining } = profileSchema.parse(profile);
  expect(trainingUsage(aiTraining)).toBe("train-ai=n");
  const rules = crawlRules(undefined, aiTraining);
  expect(rules).toContain("Content-Signal: search=yes, ai-train=no");
  expect(rules).toContain("User-agent: __usage_ai-training");
  expect(rules).toContain("User-agent: GPTBot");
  expect(rules).toContain("\nDisallow: /\n");
  expect(rules).not.toContain("OAI-SearchBot");

  const on = profileSchema.parse({ ...profile, aiTraining: true });
  expect(trainingUsage(on.aiTraining)).toBe("train-ai=y");
  const allowed = crawlRules(undefined, on.aiTraining);
  expect(allowed).toContain("Content-Signal: search=yes, ai-train=yes");
  expect(allowed).not.toContain("\nDisallow: /\n");
});

test("an explicit training opt-out keeps search open", () => {
  expect(trainingUsage(false)).toBe("train-ai=n");
  expect(crawlRules(undefined, false)).toBe(crawlRules(undefined));
});

test("allows training on opted-in pages and their threads", () => {
  const group = [
    "User-agent: __usage_ai-training",
    "User-agent: GPTBot",
    "User-agent: ClaudeBot",
    "User-agent: Applebot-Extended",
    "Disallow: /",
  ];
  const rules = crawlRules(undefined, ["alex", "robin"]);
  expect(rules.trimEnd().split("\n\n")).toEqual([
    "User-agent: *\nDisallow: /admin/",
    [
      ...group,
      "Allow: /alex$",
      "Allow: /alex/",
      "Allow: /robin$",
      "Allow: /robin/",
    ].join("\n"),
  ]);
  expect(crawlRules(undefined, []).trimEnd().split("\n\n")).toEqual([
    "User-agent: *\nDisallow: /admin/",
    group.join("\n"),
  ]);
});

test("escapes profile text and preserves person data", () => {
  const owner = profileSchema.parse({
    ...profile,
    name: "Robin & Alex",
    bio: "Prints </script> & ink",
    links: [{ url: "https://example.com/robin" }],
  });
  const json = profileJsonLd(owner, "https://robin.example");
  expect(json).not.toMatch(/[<&]/u);
  expect(JSON.parse(json)).toEqual({
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: "Robin & Alex",
      description: "Prints </script> & ink",
      image: `https://robin.example${owner.avatar.src}`,
      sameAs: ["https://example.com/robin"],
    },
  });
});

test("keeps a relative profile image when no origin is known", () => {
  const owner = profileSchema.parse({ ...profile, links: undefined });
  const json = profileJsonLd(owner, undefined);
  expect(JSON.parse(json)).toMatchObject({
    mainEntity: { image: owner.avatar.src, sameAs: [] },
  });
});

test("describes work for agents on one line each", () => {
  const post = { pictures: [], links: [], credits: [] };
  const site = toSite({
    look: {},
    profile: profileSchema.parse(profile),
    work: [
      { ...post, id: "a", title: "Kite", text: "Flies.\nHigh." },
      {
        ...post,
        id: "b",
        title: "Boat",
        links: [{ url: "https://a.example" }],
      },
    ],
  });
  expect(agentNotes(site)).toContain(
    "- Kite: Flies. High.\n- [Boat](https://a.example)\n",
  );
});

test("knows common sites, even from a half typed address", () => {
  expect(isKnownSite("https://www.instagram.com/robin")).toBe(true);
  expect(isKnownSite("https://robin.example")).toBe(false);
  expect(isKnownSite("https://")).toBe(false);
});
