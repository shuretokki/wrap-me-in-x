import { error } from "@sveltejs/kit";
import content from "virtual:site";
import { hasSteps } from "#lib/content/work-fields.ts";
import type { EntryGenerator, PageServerLoad } from "./$types";

export const entries: EntryGenerator = () =>
  "site" in content
    ? content.site.work.filter(hasSteps).map(({ id }) => ({
        id: encodeURIComponent(id),
      }))
    : [];

export const load: PageServerLoad = ({ params }) => {
  const work = "site" in content ? content.site.work : [];
  const post = work.find(({ id }) => id === params.id);
  if (post === undefined || !hasSteps(post)) {
    error(404, "This post has no thread.");
  }
  return { post };
};
