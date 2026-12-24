import { createStore, get, promisifyRequest } from "idb-keyval";
import { ResultAsync } from "neverthrow";
import { z } from "zod";
import { joinLinks } from "../lib/content/schema";
import type { SiteDocuments } from "../lib/content/site";

const VERSION = "studio-draft-4";
const drafts = createStore("wrap-me-in-x", "drafts");
const picture = z.object({
  src: z.string(),
  width: z.number(),
  height: z.number(),
});
// a draft may hold empty or wrong text, and its shape must still fit.
const shape = z.object({
  look: z.looseObject({}),
  profile: z.looseObject({
    name: z.string(),
    banner: picture,
    avatar: picture,
  }),
  work: z.array(
    z.looseObject({
      id: z.string(),
      title: z.string(),
      pictures: z.array(picture),
      links: z.array(z.object({ url: z.string() })),
      credits: z.array(
        z.object({ label: z.string(), value: z.string() }),
      ),
    }),
  ),
});

function isDraft(doc: unknown): doc is SiteDocuments {
  return shape.safeParse(doc).success;
}

// an older draft holds a main address apart from its links.
const stored = z.looseObject({
  profile: z.preprocess(joinLinks, z.unknown()),
});

/**
 * Read a draft that this browser keeps for one site.
 *
 * @param site - Name that never changes for this site.
 * @returns Stored documents, undefined when nobody saved any or
 * their shape no longer fits, or a message when storage is blocked.
 */
export function readDraft(site: string) {
  return ResultAsync.fromPromise(
    get<unknown>(`${VERSION}:${site}`, drafts),
    String,
  ).map((doc) => {
    const { data } = stored.safeParse(doc);
    return isDraft(data) ? data : undefined;
  });
}

/**
 * Keep one site's draft in this browser and replace an earlier one.
 *
 * @param site - Name that never changes for this site.
 * @param docs - Documents to keep.
 * @returns Empty success, or a message when storage is blocked or
 * full.
 */
export function writeDraft(site: string, docs: SiteDocuments) {
  const write = drafts("readwrite", (store) => {
    store.put(docs, `${VERSION}:${site}`);
    // a closing page drops a write that waits for its own commit.
    store.transaction.commit();
    return promisifyRequest(store.transaction);
  });
  return ResultAsync.fromPromise(write, String);
}
