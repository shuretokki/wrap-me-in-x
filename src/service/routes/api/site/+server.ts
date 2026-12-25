import { env } from "cloudflare:workers";
import type { RequestHandler } from "@sveltejs/kit";
import { Effect } from "effect";
import { z } from "zod";
import { saveRequest } from "../../../../boundary/api-contract";
import type {
  SaveAnswer,
  SiteAnswer,
} from "../../../../boundary/api-contract";
import { parseJson } from "../../../../boundary/json";
import { answer, readJson } from "../../../server/failures";
import { readGithub } from "../../../server/github-source";
import { findOwn, saveDraft } from "../../../server/sites";
import { personOf } from "../../../server/person";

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
