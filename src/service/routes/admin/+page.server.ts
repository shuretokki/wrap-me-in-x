import { error } from "@sveltejs/kit";
import type { RequestEvent } from "@sveltejs/kit";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { database } from "#service/server/database.ts";
import { runsSetup } from "#service/server/owner.ts";

/**
 * Open our admin page for our setup owner only.
 *
 * @param event - Session and response headers.
 * @returns Owner's account ID and address of all pages. Everybody else
 * gets a 404 answer.
 */
export const load = async (
  event: Pick<RequestEvent, "locals" | "setHeaders">,
) => {
  const { user } = event.locals;
  const runs =
    user !== undefined &&
    (await Effect.runPromise(
      runsSetup(database(), user.id, env.OWNER_GITHUB_ID),
    ));
  if (!runs) {
    error(404, "Nothing is there.");
  }
  event.setHeaders({ "cache-control": "private, no-store" });
  return { owner: user.id, pages: env.PAGES_ORIGIN };
};
