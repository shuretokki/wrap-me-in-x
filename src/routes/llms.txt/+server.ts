import { error } from "@sveltejs/kit";
import content from "virtual:site";
import { agentNotes } from "../../lib/content/crawl";

export const prerender = true;

export const GET = () => {
  if ("error" in content) {
    error(500, content.error);
  }
  return new Response(agentNotes(content.site), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
