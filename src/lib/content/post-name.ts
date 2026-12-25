const NAME_LIMIT_CHARS = 40;

/**
 * Give a post a short name for labels.
 *
 * @param post - Post with optional title and text.
 * @returns A title, opening words, or Post when both are empty.
 */
export function postName(post?: {
  title?: string | undefined;
  text?: string | undefined;
}): string {
  const { title = "", text = "" } = post ?? {};
  const heading = title.trim();
  if (heading !== "") {
    return heading;
  }
  const words = text.trim().replaceAll(/\s+/gu, " ");
  if (words.length <= NAME_LIMIT_CHARS) {
    return words === "" ? "Post" : words;
  }
  const cut = words.lastIndexOf(" ", NAME_LIMIT_CHARS);
  const end = cut > 0 ? cut : words.indexOf(" ");
  return end < 0 ? words : `${words.slice(0, end)}…`;
}
