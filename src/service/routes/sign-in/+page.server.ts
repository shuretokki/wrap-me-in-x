const REASONS = new Map([
  [
    "test_version",
    "This is a test version. Only its owner can sign in.",
  ],
  [
    "young_account",
    "Your GitHub account must be at least 30 days old to join.",
  ],
  ["full_today", "Many people joined today. Try again tomorrow."],
  ["access_denied", "You cancelled on GitHub."],
]);

// anybody can write an address, which is why this page only shows our words.
export const load = ({ url }: { url: URL }) => ({
  reason:
    REASONS.get(url.searchParams.get("error") ?? "") ??
    "Sign-in did not finish. Try again from our studio.",
});
