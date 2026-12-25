import type { AccountDraft } from "../boundary/drafts";
import type { Picture } from "../lib/content/schema";
import type { SiteDocuments } from "../lib/content/site";
import { isBlank } from "./blank";

function mapPictures(
  { profile, look, work }: SiteDocuments,
  map: (pic: Picture) => Picture,
): SiteDocuments {
  const { footer } = profile;
  const { background } = look;
  return {
    profile: {
      ...profile,
      banner: map(profile.banner),
      avatar: map(profile.avatar),
      footer:
        footer?.image === undefined
          ? footer
          : { ...footer, image: map(footer.image) },
    },
    look: {
      ...look,
      background:
        background?.image === undefined
          ? background
          : { ...background, image: map(background.image) },
    },
    work: work.map((post) => ({
      ...post,
      pictures: post.pictures.filter((pic) => !isBlank(pic)).map(map),
    })),
  };
}

/**
 * List distinct local pictures that need uploads.
 *
 * @param docs - Draft documents.
 * @returns Pictures in upload order, without empty post pictures.
 */
export function localPictures(docs: SiteDocuments) {
  const pictures = new Map<string, Picture>();
  mapPictures(docs, (pic) => {
    if (pic.src.startsWith("data:")) {
      pictures.set(pic.src, pic);
    }
    return pic;
  });
  return pictures.values();
}

/**
 * Put uploaded paths and sizes into a draft.
 *
 * @param docs - Draft documents.
 * @param uploaded - Uploaded pictures keyed by their local URLs.
 * @returns New documents without empty post pictures.
 */
export function putPicturePaths(
  docs: SiteDocuments,
  uploaded: ReadonlyMap<string, Picture>,
) {
  return mapPictures(docs, (pic) => {
    const saved = uploaded.get(pic.src);
    return saved === undefined ? pic : { ...pic, ...saved };
  });
}

/** Drafts that somebody can continue after signing in. */
interface Found {
  /** Draft of this account in this browser. */
  mine: AccountDraft | undefined;
  /** What a guest made in this browser. */
  guest: AccountDraft | undefined;
  /** What our server keeps. */
  saved: SiteDocuments | null;
  revision: number;
}

function editsOf(mine: AccountDraft | undefined) {
  return mine?.unsaved === true ? mine : undefined;
}

/**
 * Choose which draft a signed-in person continues with.
 *
 * @param found - Every draft that exists.
 * @returns Draft to open, whether our server lacks it, and a second
 * draft that somebody has to choose about.
 */
export function chooseDraft(found: Found) {
  const { guest, saved, revision } = found;
  const mine = editsOf(found.mine);
  const known = mine?.revision === revision ? mine.docs : undefined;
  const others = guest?.docs;
  if (saved === null) {
    const docs = known ?? others;
    return { docs, fresh: docs !== undefined, spare: undefined };
  }
  return known === undefined
    ? // a second device saved first, or a guest worked here before.
      { docs: saved, fresh: false, spare: mine?.docs ?? others }
    : { docs: known, fresh: true, spare: others };
}
