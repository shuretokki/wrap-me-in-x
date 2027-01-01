import type { Picture, Profile, Work } from "#lib/content/schema.ts";
import { hasSteps } from "#lib/content/work-fields.ts";

export const SHARE_WIDTH_PX = 1200;
export const SHARE_HEIGHT_PX = 630;

export type SharePictures = Record<string, Picture>;

function threadPicture(post: Work, avatar: Picture) {
  return (
    post.pictures[0] ??
    post.steps?.find(({ pictures }) => pictures.length > 0)
      ?.pictures[0] ??
    avatar
  );
}

export function profileShare(profile: Profile, shares?: SharePictures) {
  const share = shares?.[profile.banner.src];
  return share === undefined
    ? share
    : { ...share, alt: `Banner of ${profile.name}` };
}

export function threadShare(
  post: Work,
  avatar: Picture,
  shares?: SharePictures,
) {
  const pic = threadPicture(post, avatar);
  const share = shares?.[pic.src];
  return share === undefined ? pic : { ...pic, ...share };
}

export function shareSources({
  profile,
  work,
}: {
  profile: Profile;
  work: Array<Work>;
}) {
  return new Set([
    profile.banner.src,
    ...work
      .filter((post) => post.hidden !== true && hasSteps(post))
      .map((post) => threadPicture(post, profile.avatar).src),
  ]);
}
