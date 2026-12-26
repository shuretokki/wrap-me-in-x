import { redirect } from "@sveltejs/kit";
import type { RequestEvent } from "@sveltejs/kit";
import { Effect } from "effect";
import { findOwn } from "#service/server/sites.ts";

/**
 * Require a published address to open this start page.
 *
 * If a session or address is missing, redirect to Studio.
 *
 * @param event - Session and response headers.
 */
export const load = async (
  event: Pick<RequestEvent, "locals" | "setHeaders">,
) => {
  event.setHeaders({ "cache-control": "private, no-store" });
  const { user } = event.locals;
  if (user === undefined) {
    redirect(302, "/studio");
  }
  const own = await Effect.runPromise(findOwn(user.id));
  if (own === undefined || own.address === null) {
    redirect(302, "/studio");
  }
};
