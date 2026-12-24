import { expect, test } from "bun:test";
import profile from "../../content/profile.json";
import { profileSchema } from "../../src/lib/content/schema";
import { isKnownSite } from "../../src/lib/content/site-name";
import { toSite } from "../../src/lib/content/site";
import {
  agentNotes,
  crawlRules,
  sitemap,
} from "../../src/lib/content/crawl";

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
