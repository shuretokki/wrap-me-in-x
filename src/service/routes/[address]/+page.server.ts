import { env } from "cloudflare:workers";
import { error, redirect } from "@sveltejs/kit";
import type { RequestEvent } from "@sveltejs/kit";
import { Effect } from "effect";
import { GITHUB_LOGIN_HEADER } from "../../../lib/content/calendar";
import { ownGithub } from "../../../lib/content/github";
import { toSite } from "../../../lib/content/site";
import { verifiedGithubLogin } from "../../server/github";
import { personOf } from "../../server/person";
import { findOwn, readDocs } from "../../server/sites";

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
  const docs = await Effect.runPromise(readDocs(own.draft));
  const login = await Effect.runPromise(
    verifiedGithubLogin(userId, docs.profile.github),
  );
  const profile = ownGithub(docs.profile, login);
  if (
    profile.github !== undefined &&
    profile.githubTab?.shown === true
  ) {
    setHeaders({ [GITHUB_LOGIN_HEADER]: profile.github });
  }
  return {
    site: toSite({ ...docs, profile }),
    origin: env.PAGES_ORIGIN,
    path: `/${params.address}`,
  };
};
