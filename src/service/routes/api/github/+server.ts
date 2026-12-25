import type { RequestHandler } from "@sveltejs/kit";
import { Effect } from "effect";
import type { GithubAnswer } from "#boundary/api-contract.ts";
import { GITHUB_LOGIN_HEADER } from "#lib/content/calendar.ts";
import { answer, Refusal } from "#service/server/failures.ts";
import { readGithub } from "#service/server/github-source.ts";
import { personOf } from "#service/server/person.ts";

/**
 * Serve cached GitHub data to its signed-in owner.
 *
 * @param event - Request with a session and optional preview login.
 * @returns Private JSON, 404 for a login mismatch, or 503 for an outage.
 */
export const GET: RequestHandler = (event) => {
  event.setHeaders({ "cache-control": "private, no-store" });
  const login = event.request.headers
    .get(GITHUB_LOGIN_HEADER)
    ?.toLowerCase();
  return answer<GithubAnswer>(
    readGithub(personOf(event.locals)).pipe(
      Effect.flatMap((graph) => {
        if (
          graph.state === "none" ||
          (graph.state === "known" &&
            login !== undefined &&
            login !== graph.login.toLowerCase())
        ) {
          return Effect.fail(
            new Refusal({
              status: 404,
              message: "GitHub is not connected.",
            }),
          );
        }
        if (graph.state !== "known" || graph.snapshot === undefined) {
          return Effect.fail(
            new Refusal({
              status: 503,
              message: "GitHub does not answer right now.",
            }),
          );
        }
        return Effect.succeed(graph.snapshot);
      }),
    ),
  );
};
