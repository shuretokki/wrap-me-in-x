import type { ValidateUserInfoSource } from "better-auth";

const DAY_MS = 86_400_000;
const MIN_GITHUB_AGE_DAYS = 30;
const MAX_NEW_PEOPLE_PER_DAY = 50;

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

/**
 * Slow down programs that sign up with many GitHub accounts.
 *
 * Somebody who already has an account always passes. Two people who
 * join at once can pass a daily limit together.
 *
 * @param source - How a person signs in.
 * @param countSince - Counts accounts created after a time.
 * @returns A refusal, or nothing when a person may continue.
 */
export async function refuseNewcomer(
  source: ValidateUserInfoSource,
  countSince: (time: Date) => Promise<number>,
) {
  if (source.action !== "create-user" || source.method !== "oauth") {
    return undefined;
  }
  const now = Date.now();
  const born = Date.parse(
    String(source.oauth?.profile?.["created_at"]),
  );
  // a missing date gives no number, which this comparison refuses too.
  if (!(now - born >= MIN_GITHUB_AGE_DAYS * DAY_MS)) {
    return {
      error: "young_account",
      errorDescription: "This GitHub account is too new.",
    };
  }
  const people = await countSince(new Date(now - DAY_MS));
  return people < MAX_NEW_PEOPLE_PER_DAY
    ? undefined
    : {
        error: "full_today",
        errorDescription: "Too many people joined today.",
      };
}
