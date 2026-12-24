import { siteOrigin } from "../../boundary/origin";
import { sitemap } from "../../lib/content/crawl";

export const prerender = true;

export const GET = () =>
  new Response(sitemap(siteOrigin), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
