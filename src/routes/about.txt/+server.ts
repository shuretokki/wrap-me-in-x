import { error } from "@sveltejs/kit";
import content from "virtual:site";
import { siteOrigin } from "#boundary/origin.ts";
import { aboutText } from "#lib/content/crawl.ts";

export const prerender = true;

export const GET = () => {
  if ("error" in content) {
    error(500, content.error);
  }
  const page = siteOrigin === undefined ? undefined : `${siteOrigin}/`;
  return new Response(aboutText(content.site.profile, page), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
