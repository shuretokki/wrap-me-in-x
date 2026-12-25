import { err, ok, ResultAsync } from "neverthrow";
import type { Result } from "neverthrow";
import {
  endSession,
  publishSite,
  readAccount,
  saveSite,
  startSignIn,
  takeDownSite,
  uploadPicture,
} from "#boundary/account.ts";
import type { Trouble } from "#boundary/account.ts";
import {
  forgetAccountDraft,
  readAccountDraft,
  writeAccountDraft,
} from "#boundary/drafts.ts";
import {
  makeSharePicture,
  wholePicture,
} from "#boundary/picture-file.ts";
import { draftGithub } from "#lib/content/github.ts";
import type { GithubIdentity } from "#lib/content/github.ts";
import type { Picture } from "#lib/content/schema.ts";
import { shareSources } from "#lib/content/share-picture.ts";
import type { SharePictures } from "#lib/content/share-picture.ts";
import type { SiteDocuments } from "#lib/content/site.ts";
import { createAccountAction } from "./account-action.svelte";
import {
  chooseDraft,
  localPictures,
  putPicturePaths,
} from "./account-docs";
import type { Spare } from "./account-docs";
import { blank } from "./blank.ts";
import type { DraftStorage } from "./draft.svelte";

const SAVE_DELAY_MS = 3000;
const PICTURE_PX = 1536;
const PDF =
  "Publishing a PDF comes later. Use a link to your CV for now.";

const readLocal = async (who: string | undefined) =>
  (await readAccountDraft(who)).unwrapOr(undefined);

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

function cleanGithub(docs: SiteDocuments, github: GithubIdentity) {
  const clean = draftGithub(docs.profile, github);
  return clean === docs.profile ? docs : { ...docs, profile: clean };
}

function chooseOwn(
  found: Parameters<typeof chooseDraft>[0],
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

// a guest needs no reason, and others see what went wrong.
const reasonOf = ({ status, message }: Trouble) =>
  status === 401 ? undefined : message;

// a saved draft is valid, which leaves its address to refuse.
const isAddressRefusal = ({ status }: Trouble) =>
  status === 400 || status === 409;

async function readGuest() {
  const guest = await readLocal(undefined);
  if (guest === undefined) {
    return undefined;
  }
  const docs = cleanGithub(guest.docs, { state: "none" });
  if (docs === guest.docs) {
    return guest;
  }
  const clean = { ...guest, docs };
  await writeAccountDraft(undefined, clean);
  return clean;
}

/**
 * Keep a studio in step with somebody's account.
 *
 * @returns What our server knows, actions for it, and a place for
 * drafts that saves them there a moment after each change.
 */
export function createAccount() {
  let status = $state<"loading" | "guest" | "member">("loading");
  let address = $state("");
  let published = $state(false);
  let pages = $state("");
  let github = $state.raw<GithubIdentity>({ state: "none" });
  let saving = $state<"saved" | "saving" | "failed">("saved");
  let trouble = $state<string>();
  let addressProblem = $state<{ address: string; message: string }>();
  const action = createAccountAction(() => {
    trouble = undefined;
  });
  let spares = $state.raw<Array<Spare>>([]);
  let refused = $state(false);
  /** Documents that our server holds. */
  let stored: SiteDocuments | undefined;
  // stays after a session ends, or a guest could see this draft.
  let owner: string | undefined;
  let revision = 0;
  let latest: SiteDocuments | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  // one save at a time, or our own revisions would collide.
  let turn: Promise<unknown> = Promise.resolve();
  const uploaded = new Map<string, Picture>();

  const keep = (docs: SiteDocuments, unsaved: boolean) =>
    writeAccountDraft(owner, { docs, revision, unsaved });

  async function upload(who: string, docs: SiteDocuments) {
    for (const { src } of localPictures(docs)) {
      if (!uploaded.has(src)) {
        // a canvas also turns our drawn empty picture into a file.
        const res = await (src.includes(";base64,")
          ? uploadPicture(who, src)
          : wholePicture(src, PICTURE_PX)
              .mapErr((message): Trouble => ({ status: 0, message }))
              .andThen((picture) => uploadPicture(who, picture.src)));
        if (res.isErr()) {
          return err(res.error);
        }
        uploaded.set(src, res.value);
      }
    }
    return ok(putPicturePaths(docs, uploaded));
  }

  async function save(
    who: string,
    docs: SiteDocuments,
    publishing: boolean,
  ): Promise<Result<undefined, Trouble>> {
    if (docs.profile.cv?.startsWith("data:") === true) {
      return err({ status: 400, message: PDF });
    }
    const ready = await upload(who, docs);
    if (ready.isErr()) {
      return err(ready.error);
    }
    const doc = ready.value;
    if (publishing) {
      doc.shares = await uploadShares(
        who,
        doc,
        uploaded.get(blank.src)?.src,
      );
    }
    const res = await saveSite(who, doc, revision);
    if (res.isErr()) {
      return err(res.error);
    }
    ({ revision } = res.value);
    stored = docs;
    await keep(latest ?? docs, latest !== docs);
    return ok(undefined);
  }

  function store(who: string, docs: SiteDocuments, publishing = false) {
    clearTimeout(timer);
    saving = "saving";
    const run = turn.then(async () => {
      const res = await save(who, docs, publishing);
      if (res.isErr()) {
        saving = "failed";
      } else if (stored === latest || latest === undefined) {
        saving = "saved";
      }
      trouble = res.isErr() ? res.error.message : undefined;
      if (res.isErr() && res.error.status === 401) {
        status = "guest";
      }
      return res.isOk();
    });
    turn = run;
    return run;
  }

  function plan(who: string, docs: SiteDocuments) {
    clearTimeout(timer);
    saving = "saving";
    timer = setTimeout(() => void store(who, docs), SAVE_DELAY_MS);
  }

  async function open() {
    const [guest, res] = await Promise.all([
      readGuest(),
      readAccount(),
    ]);
    if (res.isErr()) {
      status = "guest";
      trouble = reasonOf(res.error);
      return guest?.docs;
    }
    const { value } = res;
    ({ owner, revision, published, pages } = value);
    github = value.github;
    address = value.address ?? "";
    const mine = await readLocal(value.owner);
    const { docs: saved } = value;
    const next = chooseOwn({ mine, guest, saved, revision }, github);
    const { docs, fresh } = next;
    ({ spares } = next);
    latest = docs;
    stored = fresh ? undefined : docs;
    if (docs !== undefined && fresh) {
      const kept = await keep(docs, true);
      plan(value.owner, docs);
      if (spares.length === 0 && kept.isOk()) {
        await forgetAccountDraft(undefined);
      }
    }
    status = "member";
    return docs;
  }

  // everything somebody typed is safe on our server after this.
  async function settle(who: string) {
    clearTimeout(timer);
    await turn;
    return latest === undefined || latest === stored
      ? true
      : store(who, latest);
  }

  const storage: DraftStorage = {
    read: () => ResultAsync.fromPromise(open(), String),
    write(docs) {
      latest = docs;
      if (status === "member" && owner !== undefined) {
        plan(owner, docs);
      }
      return keep(docs, true);
    },
  };

  return {
    storage,
    action,
    get status() {
      return status;
    },
    get address() {
      return address;
    },
    get published() {
      return published;
    },
    get live() {
      return status === "member" && published
        ? `${pages}/${address}`
        : undefined;
    },
    get pages() {
      return pages;
    },
    get githubLogin() {
      return status === "member" && github.state === "known"
        ? github.login
        : undefined;
    },
    get githubUnavailable() {
      return status === "member" && github.state === "unavailable";
    },
    get saving() {
      return saving;
    },
    get trouble() {
      return trouble;
    },
    get addressProblem() {
      return addressProblem;
    },
    signIn: () =>
      action.run("Opening GitHub…", async () => {
        const res = await startSignIn();
        if (res.isErr()) {
          trouble = res.error.message;
          return false;
        }
        location.assign(res.value.url);
        return true;
      }),
    // another draft to decide about, if any.
    get spare() {
      return spares[0];
    },
    // keep one of two drafts. a draft goes only after its rival is safe.
    async decide(docs: SiteDocuments, { from }: Spare) {
      const kept = await keep(docs, docs !== stored);
      if (kept.isErr()) {
        trouble = kept.error;
        return false;
      }
      if (from === "guest") {
        await forgetAccountDraft(undefined);
      }
      spares = spares.slice(1);
      return true;
    },
    // whether a last save before signing out failed.
    get refused() {
      return refused;
    },
    // a second try leaves unsaved work in this browser for its owner.
    signOut: () =>
      action.run("Signing out…", async () => {
        if (owner === undefined) {
          return false;
        }
        const safe = await settle(owner);
        if (!safe && !refused) {
          refused = true;
          return false;
        }
        const res = await endSession();
        if (res.isErr()) {
          trouble = res.error.message;
          return false;
        }
        if (safe) {
          await forgetAccountDraft(owner);
        }
        location.reload();
        return true;
      }),
    publish: (wanted: string, docs: SiteDocuments) =>
      action.run("Publishing…", async () => {
        addressProblem = undefined;
        latest = docs;
        if (owner === undefined || !(await store(owner, docs, true))) {
          return;
        }
        const res = await publishSite(owner, wanted);
        if (res.isOk()) {
          address = wanted.trim().toLowerCase();
          published = true;
        } else if (isAddressRefusal(res.error)) {
          addressProblem = {
            address: wanted,
            message: res.error.message,
          };
        } else {
          trouble = res.error.message;
        }
      }),
    takeDown: () =>
      action.run("Taking it down…", async () => {
        if (owner === undefined) {
          return;
        }
        const res = await takeDownSite(owner);
        trouble = res.isErr() ? res.error.message : undefined;
        published = res.isErr() && published;
      }),
  };
}

export type Account = ReturnType<typeof createAccount>;
