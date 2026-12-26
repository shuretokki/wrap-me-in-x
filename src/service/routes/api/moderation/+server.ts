import type { RequestHandler } from "@sveltejs/kit";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import {
  closeReportRequest,
  unblockRequest,
} from "#boundary/api-contract.ts";
import { database } from "#service/server/database.ts";
import { answer, readJson, Refusal } from "#service/server/failures.ts";
import { runsSetup } from "#service/server/owner.ts";
import { personOf } from "#service/server/person.ts";
import {
  closeReport,
  readReports,
  unblock,
} from "#service/server/reports.ts";

const MAX_REVIEW_BODY_KB = 4;

function requireOwner(locals: App.Locals) {
  return runsSetup(
    database(),
    personOf(locals),
    env.OWNER_GITHUB_ID,
  ).pipe(
    Effect.flatMap((runs) =>
      runs
        ? Effect.void
        : new Refusal({ status: 404, message: "Nothing is there." }),
    ),
  );
}

/**
 * Read reports and blocks for our setup owner.
 *
 * @param event - Request with session and response headers.
 * @returns Private report list or a refusal.
 */
export const GET: RequestHandler = (event) => {
  event.setHeaders({ "cache-control": "private, no-store" });
  return answer(
    requireOwner(event.locals).pipe(
      Effect.andThen(readReports(database())),
    ),
  );
};

/**
 * Act on one report as our setup owner.
 *
 * @param event - Signed-in request carrying a decision.
 * @returns Confirmation or a refusal.
 */
export const POST: RequestHandler = (event) =>
  answer(
    requireOwner(event.locals).pipe(
      Effect.andThen(
        readJson(event.request, closeReportRequest, MAX_REVIEW_BODY_KB),
      ),
      Effect.flatMap((decision) =>
        closeReport(
          {
            db: database(),
            files: env.FILES,
            owner: env.OWNER_GITHUB_ID,
          },
          decision,
        ),
      ),
    ),
  );

/**
 * Lift a GitHub account's block as our setup owner.
 *
 * @param event - Signed-in request naming a GitHub account.
 * @returns Confirmation or a refusal.
 */
export const DELETE: RequestHandler = (event) =>
  answer(
    requireOwner(event.locals).pipe(
      Effect.andThen(
        readJson(event.request, unblockRequest, MAX_REVIEW_BODY_KB),
      ),
      Effect.flatMap(({ githubId }) => unblock(database(), githubId)),
    ),
  );
