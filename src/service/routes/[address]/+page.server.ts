import { env } from "cloudflare:workers";
import { error, redirect } from "@sveltejs/kit";
import { Effect } from "effect";
import { toSite } from "../../../lib/content/site";
import { personOf } from "../../server/person";
import { findOwn, readDocs } from "../../server/sites";

export const load = async ({
  isSubRequest,
  locals,
  params,
}: {
  isSubRequest: boolean;
  locals: App.Locals;
  params: { address: string };
}) => {
  // only our own publishing step draws a page here.
  if (!isSubRequest) {
    redirect(302, `${env.PAGES_ORIGIN}/${params.address}`);
  }
  const own = await Effect.runPromise(findOwn(personOf(locals)));
  if (own === undefined) {
    error(404, "Nobody has a page here.");
  }
  const docs = await Effect.runPromise(readDocs(own.draft));
  return {
    site: toSite(docs),
    origin: env.PAGES_ORIGIN,
    path: `/${params.address}`,
  };
};
