import content from "virtual:site";
import { siteOrigin } from "#boundary/origin.ts";
import { ABOUT_FILE, sitemap } from "#lib/content/crawl.ts";
import { hasSteps } from "#lib/content/work-fields.ts";

export const prerender = true;

export const GET = () => {
  const work = "site" in content ? content.site.work : [];
  const threads = work
    .filter(hasSteps)
    .map(({ id }) => `/post/${encodeURIComponent(id)}`);
  return new Response(
    sitemap(siteOrigin, [
      "/",
      "/privacy",
      `/${ABOUT_FILE}`,
      ...threads,
    ]),
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
};
