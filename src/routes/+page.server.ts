import { error } from "@sveltejs/kit";
import content from "virtual:site";
import type { Site } from "../lib/content/schema";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = (): Site => {
  if ("error" in content) {
    process.stderr.write(`${content.error}\n`);
    error(500, content.error);
  }
  return content.site;
};
