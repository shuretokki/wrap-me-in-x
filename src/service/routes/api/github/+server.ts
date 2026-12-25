import type { RequestHandler } from "@sveltejs/kit";
import { Effect } from "effect";
import { GITHUB_LOGIN_HEADER } from "../../../../lib/content/calendar";
import { answer, Refusal } from "../../../server/failures";
import { readGithub } from "../../../server/github";
import { personOf } from "../../../server/person";

/**
 * Serve a calendar only to its signed-in owner.
 *
 * @param event - Request with a session and an optional preview login.
 * @returns A private JSON response, or 404 if no calendar matches.
 */
export const GET: RequestHandler = (event) => {
  event.setHeaders({ "cache-control": "private, no-store" });
  const login = event.request.headers
    .get(GITHUB_LOGIN_HEADER)
    ?.toLowerCase();
  return answer(
    readGithub(personOf(event.locals)).pipe(
      Effect.flatMap((graph) => {
        if (
          graph === null ||
          (login !== undefined && login !== graph.login.toLowerCase())
        ) {
          return Effect.fail(
            new Refusal({ status: 404, message: "No calendar." }),
          );
        }
        return Effect.succeed(graph.calendar);
      }),
    ),
  );
};
