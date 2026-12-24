import { siteOrigin } from "../../boundary/origin";
import { crawlRules } from "../../lib/content/crawl";

export const prerender = true;

export const GET = () =>
  new Response(crawlRules(siteOrigin), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
