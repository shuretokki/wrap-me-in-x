import { expect, test } from "bun:test";
import profile from "#content/profile.json";
import {
  aboutText,
  agentNotes,
  crawlRules,
  profileJsonLd,
  serviceJsonLd,
  sitemap,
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
  expect(sitemap("https://a.example")).toContain(
    "<loc>https://a.example/about.txt</loc>",
  );
  expect(crawlRules("https://a.example")).toContain(
    "Sitemap: https://a.example/sitemap.xml",
  );
});

test("allows training only on public summaries", () => {
  const base = "User-agent: *\nDisallow: /admin/";
  const group = [
    "User-agent: __usage_ai-training",
    "User-agent: GPTBot",
    "User-agent: ClaudeBot",
    "User-agent: Applebot-Extended",
    "User-agent: Google-Extended",
    "Disallow: /",
  ];
  expect(crawlRules(undefined).trimEnd().split("\n\n")).toEqual([
    `${base}\nContent-Signal: search=yes, ai-train=no`,
    [...group, "Allow: /about.txt$"].join("\n"),
  ]);
  const rules = crawlRules(undefined, "hosted");
  expect(rules.trimEnd().split("\n\n")).toEqual([
    base,
    [...group, "Allow: /*/about.txt$"].join("\n"),
  ]);
  const front = crawlRules(undefined, "front");
  expect(front.trimEnd().split("\n\n")).toEqual([
    base,
    group.join("\n"),
  ]);
});

test("writes only a name, one-line bio and optional address", () => {
  const owner = {
    name: "Robin Example",
    bio: "Makes\r\nsmall\nboats.",
  };
  const text = "Robin Example\n\nMakes small boats.\n";
  expect(aboutText(owner, undefined)).toBe(text);
  expect(aboutText(owner, "https://a.example/")).toBe(
    `${text}\nhttps://a.example/\n`,
  );
});

test("names our service for search engines", () => {
  const json = serviceJsonLd("A <b>", "https://a.example");
  expect(json).not.toContain("<");
  expect(JSON.parse(json)).toEqual({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "A <b>",
    url: "https://a.example/",
  });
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
  expect(aboutText(site.profile, undefined)).not.toMatch(/Kite|Boat/);
});

test("knows common sites, even from a half typed address", () => {
  expect(isKnownSite("https://www.instagram.com/robin")).toBe(true);
  expect(isKnownSite("https://robin.example")).toBe(false);
  expect(isKnownSite("https://")).toBe(false);
});
