import { z } from "zod";

const withMainUrl = z.looseObject({
  url: z.string(),
  links: z.array(z.unknown()).nullish(),
});
const withNumbers = z.looseObject({
  numbers: z.array(z.unknown()).nullish(),
  followers: z.unknown().optional(),
  following: z.unknown().optional(),
});

function joinLinks(doc: unknown) {
  const old = withMainUrl.safeParse(doc);
  if (!old.success) {
    return doc;
  }
  const { url: main, links, ...rest } = old.data;
  const first = main === "" ? [] : [{ url: main }];
  return { ...rest, links: [...first, ...(links ?? [])] };
}

/**
 * Bring an older profile to its current shape.
 *
 * @param doc - Profile from a file or a stored draft.
 * @returns Profile with one list of links and one choice about its
 * post count, or `doc` itself when it is no profile.
 */
export function updateProfile(doc: unknown) {
  const old = withNumbers.safeParse(joinLinks(doc));
  if (!old.success) {
    return doc;
  }
  const {
    numbers,
    followers: _followers,
    following: _following,
    ...rest
  } = old.data;
  return numbers?.includes("posts") === true
    ? { showPosts: true, ...rest }
    : rest;
}
