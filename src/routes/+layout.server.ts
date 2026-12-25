import { error } from "@sveltejs/kit";
import content from "virtual:site";
import { siteOrigin } from "../boundary/origin";
import type { Site } from "../lib/content/schema";
import type { LayoutServerLoad } from "./$types";

interface PageBase {
  site: Site;
  /** Live address without a path, when a build knows it. */
  origin: string | undefined;
  hasCalendar: boolean;
}

export const load: LayoutServerLoad = (): PageBase => {
  if ("error" in content) {
    process.stderr.write(`${content.error}\n`);
    error(500, content.error);
  }
  return {
    site: content.site,
    origin: siteOrigin,
    hasCalendar: content.hasCalendar,
  };
};
