import type { Profile } from "./schema.ts";

/**
 * Keep GitHub settings only for a verified login.
 *
 * @param profile - Profile that may hold GitHub settings.
 * @param login - Login from GitHub or from an owner's folder.
 * @returns Profile with only authorized GitHub settings.
 */
export function ownGithub(profile: Profile, login?: string): Profile {
  if (profile.github === undefined && profile.githubTab === undefined) {
    return profile;
  }
  if (
    login !== undefined &&
    typeof profile.github === "string" &&
    profile.github.toLowerCase() === login.toLowerCase()
  ) {
    return profile;
  }
  const { github: _, githubTab: __, ...rest } = profile;
  return rest;
}
