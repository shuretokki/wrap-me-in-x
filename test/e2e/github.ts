import type { GithubRepo } from "../../src/boundary/github";

/**
 * Make a public repository for a browser mock.
 *
 * @param name - Repository name under Robin's account.
 * @param details - Fields that differ from this example.
 * @returns Repository in GitHub's REST format.
 */
export function githubRepo(
  name: string,
  details: Partial<GithubRepo> = {},
) {
  return {
    name,
    html_url: `https://github.com/Robin/${name}`,
    stargazers_count: 7,
    description: "Built for a small screen.",
    language: "TypeScript",
    homepage: null,
    created_at: "2024-04-05T00:00:00Z",
    pushed_at: "2026-01-01T00:00:00Z",
    fork: false,
    archived: false,
    ...details,
  } satisfies GithubRepo;
}

export const RELEASE_URL =
  "https://github.com/Robin/lily-pond/releases/tag/v1";

/**
 * Make a visit's recent activity for a browser mock.
 *
 * @returns Events dated at call time, including a non-GitHub release URL.
 */
export function publicActivity() {
  const base = {
    created_at: new Date().toISOString(),
    repo: { name: "Robin/lily-pond" },
    public: true,
  };
  return [
    { ...base, type: "PushEvent", id: "1", payload: {} },
    { ...base, type: "PushEvent", id: "2", payload: {} },
    { ...base, type: "CreateEvent", id: "3", payload: {} },
    { ...base, type: "DeleteEvent", id: "6", payload: {} },
    {
      ...base,
      type: "PushEvent",
      id: "7",
      payload: { ref: "refs/heads/new", before: "0".repeat(40) },
    },
    {
      ...base,
      type: "ReleaseEvent",
      id: "4",
      payload: {
        action: "published",
        release: { tag_name: "v1", html_url: RELEASE_URL },
      },
    },
    {
      ...base,
      type: "ReleaseEvent",
      id: "5",
      payload: {
        action: "published",
        release: {
          tag_name: "unsafe",
          html_url: "https://example.com",
        },
      },
    },
  ];
}
