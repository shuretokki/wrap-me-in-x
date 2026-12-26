import { error, redirect } from "@sveltejs/kit";
import type { RequestEvent } from "@sveltejs/kit";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { GITHUB_LOGIN_HEADER } from "#lib/content/calendar.ts";
import { profileJsonLd } from "#lib/content/crawl.ts";
import {
  profileShare,
  threadShare,
} from "#lib/content/share-picture.ts";
import { toSite } from "#lib/content/site.ts";
import { hasSteps } from "#lib/content/work-fields.ts";
import { readGithub } from "#service/server/github-source.ts";
import { personOf } from "#service/server/person.ts";
import { readPublishDocs } from "#service/server/site-docs.ts";
import { findOwn } from "#service/server/sites.ts";
import { keyFromSlug, threadKey } from "#service/thread-address.ts";

export const load = async ({
  isSubRequest,
  locals,
  params,
  setHeaders,
  url,
}: {
  isSubRequest: boolean;
  locals: App.Locals;
  params: { address: string; thread?: string };
  setHeaders: RequestEvent["setHeaders"];
  url: URL;
}) => {
  // only our own publishing step draws a page here.
  if (!isSubRequest) {
    redirect(302, `${env.PAGES_ORIGIN}${url.pathname}`, {
      external: [env.PAGES_ORIGIN],
    });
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
  const site = toSite(res.success);
  const { shares } = res.success;
  const path = `/${params.address}`;
  const page = {
    site,
    origin: env.PAGES_ORIGIN,
    appOrigin: env.APP_ORIGIN,
    path,
  };
  if (params.thread === undefined) {
    return {
      ...page,
      picture: profileShare(site.profile, shares),
      json: profileJsonLd(site.profile, page.origin),
    };
  }
  const key = keyFromSlug(url.pathname.split("/").at(-1) ?? "");
  const post = site.work.find(
    (el) => hasSteps(el) && threadKey(el.id) === key,
  );
  if (post === undefined) {
    error(404, "This post has no thread.");
  }
  const picture = threadShare(post, site.profile.avatar, shares);
  return { ...page, post, picture };
};
