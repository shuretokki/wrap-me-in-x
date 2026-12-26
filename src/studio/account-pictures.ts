import { err, ok } from "neverthrow";
import { uploadPicture } from "#boundary/account.ts";
import type { Trouble } from "#boundary/account.ts";
import {
  makeSharePicture,
  wholePicture,
} from "#boundary/picture-file.ts";
import type { Picture } from "#lib/content/schema.ts";
import { shareSources } from "#lib/content/share-picture.ts";
import type { SharePictures } from "#lib/content/share-picture.ts";
import type { SiteDocuments } from "#lib/content/site.ts";
import { localPictures, putPicturePaths } from "./account-docs";
import { blank } from "./blank";

const UPLOAD_MAX_WIDTH_PX = 1536;

async function uploadShares(
  who: string,
  docs: SiteDocuments,
  empty: string | undefined,
) {
  const shares: SharePictures = {};
  for (const src of shareSources(docs)) {
    if (src === empty) {
      continue;
    }
    const share = await makeSharePicture(src).andThen((data) =>
      uploadPicture(who, data),
    );
    if (share.isOk()) {
      shares[src] = share.value;
    }
  }
  return shares;
}

/**
 * Reuse picture uploads across saves in one studio.
 *
 * @returns A function that returns documents with server paths
 * or an error if a required picture upload fails.
 */
export function createPictureUploads() {
  const uploaded = new Map<string, Picture>();
  return async (
    owner: string,
    docs: SiteDocuments,
    publishing: boolean,
  ) => {
    for (const { src } of localPictures(docs)) {
      if (!uploaded.has(src)) {
        // our upload endpoint accepts raster images only.
        const res = await (src.includes(";base64,")
          ? uploadPicture(owner, src)
          : wholePicture(src, UPLOAD_MAX_WIDTH_PX)
              .mapErr((msg): Trouble => ({ status: 0, message: msg }))
              .andThen((pic) => uploadPicture(owner, pic.src)));
        if (res.isErr()) {
          return err(res.error);
        }
        uploaded.set(src, res.value);
      }
    }
    const doc = putPicturePaths(docs, uploaded);
    if (publishing) {
      doc.shares = await uploadShares(
        owner,
        doc,
        uploaded.get(blank.src)?.src,
      );
    }
    return ok(doc);
  };
}
