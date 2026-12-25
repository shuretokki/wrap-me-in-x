import type { Profile } from "./schema.ts";

/** Identity that a draft can use. */
export type GithubIdentity =
  | { state: "none" }
  | { state: "known"; login: string }
  | { state: "unavailable" };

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

/**
 * Apply a GitHub connection state to a private draft.
 *
 * If GitHub is unavailable, keep all draft settings.
 *
 * @param profile - Draft profile that may use GitHub.
 * @param github - Connection state from our server.
 * @returns Profile with settings permitted by this connection state.
 */
export function draftGithub(profile: Profile, github: GithubIdentity) {
  if (github.state === "unavailable") {
    return profile;
  }
  const login = github.state === "known" ? github.login : undefined;
  return ownGithub(profile, login);
}
