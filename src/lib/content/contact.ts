import type { Profile } from "./schema";
import { siteName } from "./site-name";

/**
 * Tell what kind of contact a value is, even before it is complete.
 *
 * @param val - Contact as a profile holds it.
 * @returns "link", "phone", or "email" for anything else.
 */
export function contactKind(val: string) {
  if (/^https:/i.test(val)) {
    return "link";
  }
  return /^\+[\d\s-]*$/.test(val) ? "phone" : "email";
}

function linkTo(val: string) {
  const kind = contactKind(val);
  if (kind === "link") {
    return { href: val, text: `Say hi on ${siteName(val)}` };
  }
  if (kind === "phone") {
    const digits = val.replaceAll(/\D/g, "");
    return {
      href: `https://wa.me/${digits}`,
      text: "Chat on WhatsApp",
    };
  }
  return { href: `mailto:${val}`, text: "Send an email", email: val };
}

/**
 * Turn each contact of a profile into a link.
 *
 * An email address, a phone number and an address each open their
 * own app. Without a contact, a profile's first link is used.
 *
 * @param profile - Profile with optional contacts.
 * @returns Links with text for their buttons, and an email address
 * that a visitor may copy. Empty without a contact or a link.
 */
export function contactLinks(profile: Profile) {
  const { contact, links = [] } = profile;
  const all = [contact ?? []].flat();
  return (
    all.length === 0 ? links.slice(0, 1).map(({ url }) => url) : all
  ).map(linkTo);
}
