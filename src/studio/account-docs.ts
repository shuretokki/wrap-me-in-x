import type { AccountDraft } from "#boundary/drafts.ts";
import { draftGithub } from "#lib/content/github.ts";
import type { GithubIdentity } from "#lib/content/github.ts";
import { mediaPathPattern } from "#lib/content/schema.ts";
import type { Picture } from "#lib/content/schema.ts";
import type { SiteDocuments } from "#lib/content/site.ts";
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
      steps: post.steps?.map((el) => ({
        ...el,
        pictures: el.pictures.map(map),
      })),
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
 * Find picture and CV paths for a site folder.
 *
 * @param docs - Saved site documents with media references.
 * @returns Distinct local paths, or an empty list without local media.
 */
export function folderMedia(docs: SiteDocuments) {
  const paths = new Set<string>();
  mapPictures(docs, (pic) => {
    paths.add(pic.src);
    return pic;
  });
  if (docs.profile.cv !== undefined) {
    paths.add(docs.profile.cv);
  }
  return [...paths].filter((path) => mediaPathPattern.test(path));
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

/** Another draft that somebody has to decide about. */
export interface Spare {
  /** Where this browser keeps it. */
  from: "mine" | "guest";
  docs: SiteDocuments;
}

function spareOf(from: Spare["from"], draft: AccountDraft | undefined) {
  const spares: Array<Spare> = [];
  if (draft !== undefined) {
    spares.push({ from, docs: draft.docs });
  }
  return spares;
}

function editsOf(mine: AccountDraft | undefined) {
  return mine?.unsaved === true ? mine : undefined;
}

/**
 * Choose which draft a signed-in person continues with.
 *
 * @param found - Every draft that exists.
 * @returns Draft to open, whether our server lacks it, and other
 * drafts to decide about, one after another.
 */
export function chooseDraft(found: Found) {
  const { guest, saved, revision } = found;
  const mine = editsOf(found.mine);
  const known = mine?.revision === revision ? mine.docs : undefined;
  const others = spareOf("guest", guest);
  if (known !== undefined) {
    return { docs: known, fresh: true, spares: others };
  }
  // a second device saved first.
  const overtaken = spareOf("mine", mine);
  if (saved !== null) {
    const spares = [...overtaken, ...others];
    return { docs: saved, fresh: false, spares };
  }
  return { docs: guest?.docs, fresh: guest !== undefined, spares: [] };
}

/**
 * Match a draft's GitHub settings to a GitHub identity.
 *
 * @param docs - Draft to check.
 * @param github - GitHub identity or lookup state.
 * @returns Same draft when nothing changes, or a corrected copy.
 */
export function cleanGithub(
  docs: SiteDocuments,
  github: GithubIdentity,
) {
  const clean = draftGithub(docs.profile, github);
  return clean === docs.profile ? docs : { ...docs, profile: clean };
}

/**
 * Choose a draft for an account and check its GitHub settings.
 *
 * If GitHub identity is unavailable, keep existing GitHub settings.
 *
 * @param found - Drafts from this browser and account.
 * @param github - GitHub identity or lookup state.
 * @returns Draft or undefined, its save flag, and drafts to review.
 */
export function chooseAccountDraft(
  found: Found,
  github: GithubIdentity,
) {
  const { docs, fresh, spares } = chooseDraft(found);
  if (github.state === "unavailable") {
    return { docs, fresh, spares };
  }
  return {
    fresh,
    docs: docs === undefined ? undefined : cleanGithub(docs, github),
    spares: spares.map((el) => ({
      ...el,
      docs: cleanGithub(el.docs, github),
    })),
  };
}
