import { redirect } from "@sveltejs/kit";
import type { RequestEvent } from "@sveltejs/kit";
import { Effect } from "effect";
import { database } from "#service/server/database.ts";
import { findOwn } from "#service/server/sites.ts";
import { readVisits } from "#service/server/visits.ts";

/**
 * Load visit totals for a person with a saved address.
 *
 * If a session or address is missing, redirect to Studio.
 *
 * @param event - Session and response headers.
 * @returns Page data with an undefined visits field if a read fails.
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
  const visits = await Effect.runPromise(
    Effect.suspend(() => readVisits(database(), own.id)),
  ).catch(() => undefined);
  return { visits };
};
