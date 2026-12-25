import { error } from "@sveltejs/kit";
import content from "virtual:site";
import { siteOrigin } from "#boundary/origin.ts";
import { profileJsonLd } from "#lib/content/crawl.ts";
import type { Picture, Site } from "#lib/content/schema.ts";
import { profileShare } from "#lib/content/share-picture.ts";
import type { LayoutServerLoad } from "./$types";

interface PageBase {
  site: Site;
  /** Live address without a path, when a build knows it. */
  origin: string | undefined;
  hasCalendar: boolean;
  share: Picture | undefined;
  json: string;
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
    share: profileShare(content.site.profile, content.shares),
    json: profileJsonLd(content.site.profile, siteOrigin),
  };
};
