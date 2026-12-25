import { env } from "cloudflare:workers";
import { error, redirect } from "@sveltejs/kit";
import type { RequestEvent } from "@sveltejs/kit";
import { Effect } from "effect";
import { GITHUB_LOGIN_HEADER } from "../../../lib/content/calendar";
import { toSite } from "../../../lib/content/site";
import { readGithub } from "../../server/github-source";
import { personOf } from "../../server/person";
import { readPublishDocs } from "../../server/site-docs";
import { findOwn } from "../../server/sites";

export const load = async ({
  isSubRequest,
  locals,
  params,
  setHeaders,
}: {
  isSubRequest: boolean;
  locals: App.Locals;
  params: { address: string };
  setHeaders: RequestEvent["setHeaders"];
}) => {
  // only our own publishing step draws a page here.
  if (!isSubRequest) {
    redirect(302, `${env.PAGES_ORIGIN}/${params.address}`);
  }
  const userId = personOf(locals);
  const own = await Effect.runPromise(findOwn(userId));
  if (own === undefined) {
    error(404, "Nobody has a page here.");
  }
  const res = await Effect.runPromise(
    Effect.result(readPublishDocs(own.draft, readGithub(userId))),
  );
  if (res._tag === "Failure") {
    if (res.failure._tag === "Refusal") {
      error(res.failure.status, res.failure.message);
    }
    error(500, "Something broke on our side.");
  }
  const { profile } = res.success;
  if (profile.github !== undefined) {
    setHeaders({ [GITHUB_LOGIN_HEADER]: profile.github });
  }
  return {
    site: toSite(res.success),
    origin: env.PAGES_ORIGIN,
    path: `/${params.address}`,
  };
};
