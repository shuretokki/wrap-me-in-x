import content from "virtual:site";
import { siteOrigin } from "#boundary/origin.ts";
import { crawlRules } from "#lib/content/crawl.ts";

export const prerender = true;

export const GET = () => {
  const on = "docs" in content && content.docs.profile.aiTraining;
  return new Response(crawlRules(siteOrigin, on), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
