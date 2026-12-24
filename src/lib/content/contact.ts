import type { Profile } from "./schema";
import { siteName } from "./site-name";

/**
 * Turn a profile's contact into one link.
 *
 * An email address, a phone number and an address each open their
 * own app. Without a contact, a profile's main link is used.
 *
 * @param profile - Profile with an optional contact.
 * @returns Link with a label for its button, and an email address
 * that a visitor may copy.
 */
export function contactLink(profile: Profile) {
  const { contact, url } = profile;
  const val = contact ?? url;
  if (val.includes("@") && !val.startsWith("https://")) {
    return { href: `mailto:${val}`, text: "Send an email", email: val };
  }
  if (val.startsWith("+")) {
    const digits = val.replaceAll(/\D/g, "");
    return {
      href: `https://wa.me/${digits}`,
      text: "Chat on WhatsApp",
    };
  }
  return { href: val, text: `Say hi on ${siteName(val)}` };
}
