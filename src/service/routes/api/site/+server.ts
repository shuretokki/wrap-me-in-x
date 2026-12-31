import type { RequestHandler } from "@sveltejs/kit";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { z } from "zod";
import { saveRequest } from "#boundary/api-contract.ts";
import type { SaveAnswer, SiteAnswer } from "#boundary/api-contract.ts";
import { parseJson } from "#boundary/json.ts";
import { database } from "#service/server/database.ts";
import { answer, readJson } from "#service/server/failures.ts";
import { readGithub } from "#service/server/github-source.ts";
import { runsSetup } from "#service/server/owner.ts";
import { personOf } from "#service/server/person.ts";
import { findOwn, saveDraft } from "#service/server/sites.ts";
import { maxDraftKb } from "#service/site-draft.ts";

type Own = Effect.Success<ReturnType<typeof findOwn>>;

const UNSAVED = {
  draft: "",
  revision: 0,
  address: null,
  published: null,
  publishedRevision: null,
  notice: null,
};

function savedSite(own: Own) {
  const {
    draft,
    revision,
    address,
    published,
    publishedRevision,
    notice,
  } = own ?? UNSAVED;
  return {
    docs: parseJson(draft, z.unknown()).unwrapOr(null),
    revision,
    address,
    published: published !== null,
    changed:
      published !== null &&
      publishedRevision !== null &&
      publishedRevision !== revision,
    notice,
  };
}

export const GET: RequestHandler = ({ locals, setHeaders }) => {
  const owner = personOf(locals);
  setHeaders({ "cache-control": "private, no-store" });
  return answer<SiteAnswer>(
    Effect.all([
      findOwn(owner),
      readGithub(owner),
      runsSetup(database(), owner, env.OWNER_GITHUB_ID),
    ]).pipe(
      Effect.map(([own, github, runs]) => ({
        owner,
        ...savedSite(own),
        runs,
        pages: env.PAGES_ORIGIN,
        github:
          github.state === "known"
            ? { state: github.state, login: github.login }
            : { state: github.state },
      })),
    ),
  );
};

export const PUT: RequestHandler = ({ locals, request }) =>
  answer<SaveAnswer>(
    readJson(request, saveRequest, maxDraftKb).pipe(
      Effect.flatMap(({ docs, revision }) =>
        saveDraft(personOf(locals), docs, { revision }),
      ),
    ),
  );
