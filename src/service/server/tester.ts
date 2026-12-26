import type { ValidateUserInfoSource } from "better-auth";

/**
 * Refuse everybody but one person in a test version.
 *
 * @param testerId - Number of a GitHub account, or empty text to let
 * everybody in.
 * @param source - How a person signs in.
 * @returns A refusal, or nothing when a person may continue.
 */
export function refuseStranger(
  testerId: string,
  source: ValidateUserInfoSource,
) {
  const id =
    source.method === "oauth" && source.oauth?.providerId === "github"
      ? String(source.oauth.profile?.["id"])
      : undefined;
  return testerId === "" || id === testerId
    ? undefined
    : {
        error: "test_version",
        errorDescription:
          "This is a test version. Only its owner can sign in.",
      };
}
