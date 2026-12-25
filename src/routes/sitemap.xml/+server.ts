import content from "virtual:site";
import { siteOrigin } from "#boundary/origin.ts";
import { sitemap } from "#lib/content/crawl.ts";
import { hasSteps } from "#lib/content/work-fields.ts";

export const prerender = true;

export const GET = () => {
  const work = "site" in content ? content.site.work : [];
  const paths = work
    .filter(hasSteps)
    .map(({ id }) => `/post/${encodeURIComponent(id)}`);
  return new Response(sitemap(siteOrigin, paths), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
