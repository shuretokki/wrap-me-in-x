import { expect, test } from "bun:test";
import { contactLinks } from "../../src/lib/content/contact";
import { shortDay } from "../../src/lib/content/day";
import { isGithub, linkLabel } from "../../src/lib/content/links";
import { profileSchema } from "../../src/lib/content/schema";
import sample from "../../content/profile.json";

const all = (contact?: string | Array<string>) =>
  contactLinks(profileSchema.parse({ ...sample, contact }));
const reach = (contact?: string) => all(contact)[0];

test("opens an app that fits each kind of contact", () => {
  expect(reach("me@example.com")).toEqual({
    href: "mailto:me@example.com",
    text: "Send an email",
    email: "me@example.com",
  });
  expect(reach("+62 812-3456-789")).toEqual({
    href: "https://wa.me/628123456789",
    text: "Chat on WhatsApp",
  });
  expect(reach("https://t.me/robin")?.text).toBe("Say hi on Telegram");
  expect(reach("https://medium.com/@robin")?.text).toBe(
    "Say hi on Medium",
  );
  expect(reach()?.href).toBe("https://example.com/robin");
});

function ok(contact: string) {
  return profileSchema.safeParse({ ...sample, contact }).success;
}

test("refuses a contact that nobody could use", () => {
  expect(ok("0812345678")).toBe(false);
  expect(ok("robin")).toBe(false);
  expect(ok("http://example.com")).toBe(false);
  expect(ok("")).toBe(true);
});

const name = (url: string, label?: string) => linkLabel({ url, label });

test("names links by what a visitor does there", () => {
  expect(name("https://github.com/robin/kite")).toBe("Code");
  expect(name("https://www.youtube.com/watch?v=1")).toBe("Watch");
  expect(name("https://open.spotify.com/track/1")).toBe("Listen");
  expect(name("https://notgithub.com/robin")).toBe("View");
  expect(name("https://github.com/robin", "Repo")).toBe("Repo");
  expect(isGithub({ url: "https://gist.github.com/1" })).toBe(true);
  expect(isGithub({ url: "https://github.com.evil.example" })).toBe(
    false,
  );
});

test("writes a year, a month or a day in few words", () => {
  const year = new Date().getFullYear();
  expect(shortDay("2019")).toBe("2019");
  expect(shortDay("2019-05")).toBe("May 2019");
  expect(shortDay("2019-05-21")).toBe("May 21, 2019");
  expect(shortDay(`${year}-05-21`)).toBe("May 21");
});

test("keeps every contact in its order", () => {
  const both = all(["+6281234567", "me@example.com"]);
  expect(both.map(({ text }) => text)).toEqual([
    "Chat on WhatsApp",
    "Send an email",
  ]);
  expect(all([])).toHaveLength(1);
  const { links: _, ...bare } = sample;
  expect(contactLinks(profileSchema.parse(bare))).toEqual([]);
});

test("tells emails and links from phone numbers", () => {
  expect(reach("+sales@example.com")?.email).toBe("+sales@example.com");
  expect(reach("HTTPS://t.me/robin")?.text).toBe("Say hi on Telegram");
});
