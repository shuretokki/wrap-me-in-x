import { error } from "@sveltejs/kit";
import content from "virtual:site";
import { threadShare } from "#lib/content/share-picture.ts";
import { hasSteps } from "#lib/content/work-fields.ts";
import type { EntryGenerator, PageServerLoad } from "./$types";

export const entries: EntryGenerator = () =>
  "site" in content
    ? content.site.work.filter(hasSteps).map(({ id }) => ({
        id: encodeURIComponent(id),
      }))
    : [];

export const load: PageServerLoad = ({ params }) => {
  if (!("site" in content)) {
    error(404, "This post has no thread.");
  }
  const post = content.site.work.find(({ id }) => id === params.id);
  if (post === undefined || !hasSteps(post)) {
    error(404, "This post has no thread.");
  }
  const picture = threadShare(
    post,
    content.site.profile.avatar,
    content.shares,
  );
  return { post, picture };
};
