import type { RequestHandler } from "@sveltejs/kit";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { z } from "zod";
import { saveRequest } from "#boundary/api-contract.ts";
import type { SaveAnswer, SiteAnswer } from "#boundary/api-contract.ts";
import { parseJson } from "#boundary/json.ts";
import { answer, readJson } from "#service/server/failures.ts";
import { readGithub } from "#service/server/github-source.ts";
import { personOf } from "#service/server/person.ts";
import { findOwn, saveDraft } from "#service/server/sites.ts";

const MAX_SITE_KB = 500;

export const GET: RequestHandler = ({ locals, setHeaders }) => {
  const owner = personOf(locals);
  setHeaders({ "cache-control": "private, no-store" });
  return answer<SiteAnswer>(
    Effect.all([findOwn(owner), readGithub(owner)]).pipe(
      Effect.map(([own, github]) => ({
        owner,
        docs: parseJson(own?.draft ?? "", z.unknown()).unwrapOr(null),
        revision: own?.revision ?? 0,
        address: own?.address ?? null,
        published: (own?.published ?? null) !== null,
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
    readJson(request, saveRequest, MAX_SITE_KB).pipe(
      Effect.flatMap(({ docs, revision }) =>
        saveDraft(personOf(locals), docs, revision),
      ),
    ),
  );
