import { Effect } from "effect";
import { GITHUB_LOGIN_HEADER } from "#lib/content/calendar.ts";
import type { SiteDocuments } from "#lib/content/site.ts";
import { hasSteps } from "#lib/content/work-fields.ts";
import { threadKey, threadSlug } from "#service/thread-address.ts";
import { ask, Refusal, StoreError } from "./failures.ts";
import { GITHUB_OUTAGE_MESSAGE } from "./site-docs.ts";

/**
 * Render every page before storage begins.
 *
 * @param address - Public address segment for this site.
 * @param posts - Posts in this release, including any threads.
 * @param draw - Request a page at its public path.
 * @returns Page bodies and storage suffixes, or a typed failure
 * when a request fails or a page lacks a content security policy.
 */
export function drawPages(
  address: string,
  posts: SiteDocuments["work"],
  draw: (path: string) => Promise<Response>,
) {
  const paths = [
    { suffix: "", path: `/${address}` },
    ...posts.filter(hasSteps).map((post) => ({
      suffix: `/${threadKey(post.id)}`,
      path: `/${address}/${threadSlug(post)}`,
    })),
  ];
  return Effect.forEach(paths, ({ suffix, path }) =>
    Effect.gen(function* () {
      const res = yield* ask(() => draw(path));
      if (res.status === 503) {
        return yield* new Refusal({
          status: 503,
          message: GITHUB_OUTAGE_MESSAGE,
        });
      }
      const policy = res.headers.get("content-security-policy");
      if (!res.ok || policy === null) {
        return yield* new StoreError({
          cause: `page answered ${res.status}`,
        });
      }
      return {
        suffix,
        path,
        policy,
        html: yield* ask(() => res.text()),
        login: res.headers.get(GITHUB_LOGIN_HEADER),
      };
    }),
  );
}
