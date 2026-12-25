import { expect, test } from "bun:test";
import { sectionSummaries } from "#studio/section-values.ts";
import { emptySite } from "#studio/start.ts";

const picture = { src: "/media/banner.webp", width: 640, height: 320 };

test("summarizes a new profile and a profile with settings", () => {
  const docs = emptySite("Robin");
  expect(sectionSummaries("Profile", docs, 0)).toEqual({
    pictures: "Nothing yet",
    bio: "Robin",
    facts: "Place, since, numbers, CV",
    action: "0 links · Follow",
    experience: "0 roles",
    footer: "Shown",
  });

  docs.profile = {
    ...docs.profile,
    avatar: picture,
    banner: picture,
    name: "",
    location: "Surabaya",
    since: "2020",
    links: [{ url: "https://example.com" }],
    action: { hidden: true },
    experience: [{ role: "Designer" }],
    footer: { hidden: true },
  };
  expect(sectionSummaries("Profile", docs, 0)).toEqual({
    pictures: "Profile picture and banner",
    bio: "No name yet",
    facts: "Surabaya · 2020",
    action: "1 link · Button hidden",
    experience: "1 role",
    footer: "Hidden",
  });
  docs.profile.action = { text: "Hire me" };
  expect(sectionSummaries("Profile", docs, 0).action).toBe(
    "1 link · Hire me",
  );
});

test("summarizes a selected post and an empty selection", () => {
  const docs = emptySite("Robin");
  docs.work = [
    { id: "boat", title: "Boat", pictures: [], links: [], credits: [] },
    {
      id: "kite",
      text: "A new kite",
      pictures: [picture],
      player: "https://vimeo.com/123456",
      steps: [{ text: "Cut a frame", pictures: [] }],
      links: [{ url: "https://example.com" }],
      credits: [{ label: "Frame", value: "Wood" }],
    },
  ];
  expect(sectionSummaries("Work", docs, 1)).toEqual({
    text: "A new kite",
    pictures: "1 picture",
    player: "Vimeo",
    thread: "1 step",
    links: "1 link",
    credits: "1 credit",
  });
  expect(sectionSummaries("Work", docs, 2)).toEqual({
    text: "No posts yet",
    pictures: "0 pictures",
    player: "No player",
    thread: "0 steps",
    links: "0 links",
    credits: "0 credits",
  });
});

test("names default and custom appearance settings", () => {
  const docs = emptySite("Robin");
  expect(sectionSummaries("Look", docs, 0)).toEqual({
    colours: "Default accent",
    buttons: "Text",
    fonts: "Pixelify Sans",
    shape: "Notched",
    icons: "Pixelarticons",
    background: "Noise",
    effect: "Squares",
    layout: "Name",
    motion: "On",
  });

  docs.look = {
    light: { accent: "#3448d6" },
    buttons: { color: "accent", shape: "round" },
    headingFont: "inter",
    icons: "lucide",
    background: { image: picture, overlay: true, shader: "waves" },
    pictures: { effect: "none" },
    topBar: "tabs",
    motion: "off",
  };
  expect(sectionSummaries("Look", docs, 0)).toEqual({
    colours: "#3448d6",
    buttons: "Accent",
    fonts: "Inter",
    shape: "Round",
    icons: "Lucide",
    background: "Waves",
    effect: "None",
    layout: "Tabs only",
    motion: "Off",
  });
});

test("distinguishes an image from an absent background", () => {
  const docs = emptySite("Robin");
  docs.look.background = { image: picture };
  expect(sectionSummaries("Look", docs, 0).background).toBe("Image");
  docs.look.background = { effect: "none" };
  expect(sectionSummaries("Look", docs, 0).background).toBe("None");
});

test("names a connected GitHub account", () => {
  const docs = emptySite("Robin");
  expect(sectionSummaries("Site", docs, 0).github).toBe(
    "GitHub disconnected",
  );
  docs.profile.github = "robin";
  expect(sectionSummaries("Site", docs, 0).github).toBe(
    "Connected as robin",
  );
});
