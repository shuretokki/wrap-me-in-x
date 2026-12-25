import { Effect } from "effect";
import { z } from "zod";
import { parseJson } from "#boundary/json.ts";
import { ownGithub } from "#lib/content/github.ts";
import type { GithubIdentity } from "#lib/content/github.ts";
import { checkSite } from "#service/site-draft.ts";
import { Refusal } from "./failures";
import type { StoreError } from "./failures";

export const GITHUB_OUTAGE_MESSAGE =
  "GitHub does not answer right now. Try again in a few minutes.";

/**
 * Read documents from a saved draft.
 *
 * @param draft - Stored JSON.
 * @returns Checked documents, or a refusal if validation fails.
 */
export function readDocs(draft: string) {
  const docs = parseJson(draft, z.unknown())
    .mapErr((err) => [err])
    .andThen(checkSite);
  if (docs.isOk()) {
    return Effect.succeed(docs.value);
  }
  const why = docs.error.join(", ");
  return Effect.fail(
    new Refusal({
      status: 400,
      message: `Your saved draft needs a fix: ${why}`,
    }),
  );
}

/**
 * Verify a stored draft again before rendering a public page.
 *
 * @param draft - Stored JSON.
 * @param readIdentity - Lookup for this draft owner's GitHub identity.
 * @returns Checked documents, or a refusal for bad JSON or an outage.
 */
export function readPublishDocs(
  draft: string,
  readIdentity: Effect.Effect<GithubIdentity, StoreError>,
) {
  return Effect.gen(function* () {
    const docs = yield* readDocs(draft);
    const { profile } = docs;
    if (
      profile.github === undefined &&
      profile.githubTab === undefined
    ) {
      return docs;
    }
    const conn = yield* readIdentity;
    if (conn.state === "unavailable") {
      return yield* new Refusal({
        status: 503,
        message: GITHUB_OUTAGE_MESSAGE,
      });
    }
    const login = conn.state === "known" ? conn.login : undefined;
    return { ...docs, profile: ownGithub(profile, login) };
  });
}
