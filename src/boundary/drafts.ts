import { createStore, del, get, promisifyRequest } from "idb-keyval";
import { ResultAsync } from "neverthrow";
import { z } from "zod";
import { joinLinks } from "#lib/content/schema.ts";
import type { SiteDocuments } from "#lib/content/site.ts";

const VERSION = "studio-draft-4";
// people who share a browser never see each other's drafts.
const accountKey = (owner: string | undefined) =>
  `${VERSION}/account:${owner ?? ""}`;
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
      title: z.string().optional(),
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

const accountDraft = z.object({
  docs: stored,
  revision: z.int().nonnegative(),
  unsaved: z.boolean(),
});

/** A draft of our service, and how far its account knows it. */
export interface AccountDraft {
  docs: SiteDocuments;
  revision: number;
  unsaved: boolean;
}

/**
 * Read documents and sync state for this browser's account studio.
 *
 * @param owner - Account it belongs to, or nothing for a guest.
 * @returns Stored draft, undefined if absent, or a storage error.
 */
export function readAccountDraft(owner: string | undefined) {
  return ResultAsync.fromPromise(
    get<unknown>(accountKey(owner), drafts),
    String,
  ).map((val): AccountDraft | undefined => {
    const { data } = accountDraft.safeParse(val);
    if (data !== undefined && isDraft(data.docs)) {
      return { ...data, docs: data.docs };
    }
    return undefined;
  });
}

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
  return write(`${VERSION}:${site}`, docs);
}

/**
 * Keep documents and their sync state in one browser write.
 *
 * @param owner - Account it belongs to, or nothing for a guest.
 * @param draft - Documents with their revision and pending status.
 * @returns Empty success or a storage error.
 */
export function writeAccountDraft(
  owner: string | undefined,
  draft: AccountDraft,
) {
  return write(accountKey(owner), draft);
}

function write(key: string, val: SiteDocuments | AccountDraft) {
  const done = drafts("readwrite", (store) => {
    store.put(val, key);
    // a closing page drops a write that waits for its own commit.
    store.transaction.commit();
    return promisifyRequest(store.transaction);
  });
  return ResultAsync.fromPromise(done, String);
}

/**
 * Remove an account's draft from this browser.
 *
 * @param owner - Account it belongs to, or nothing for a guest.
 * @returns Empty success, or a message when storage is blocked.
 */
export function forgetAccountDraft(owner: string | undefined) {
  return ResultAsync.fromPromise(
    del(accountKey(owner), drafts),
    String,
  );
}
