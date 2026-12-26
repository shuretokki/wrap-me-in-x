import { err, ok, ResultAsync } from "neverthrow";
import type { Result } from "neverthrow";
import {
  deleteUser,
  endSession,
  publishSite,
  readAccount,
  saveSite,
  startSignIn,
  takeDownSite,
} from "#boundary/account.ts";
import type { Trouble } from "#boundary/account.ts";
import { fetchFile, offerFile } from "#boundary/download.ts";
import {
  forgetAccountDraft,
  readAccountDraft,
  writeAccountDraft,
} from "#boundary/drafts.ts";
import { draftGithub } from "#lib/content/github.ts";
import type { GithubIdentity } from "#lib/content/github.ts";
import type { SiteDocuments } from "#lib/content/site.ts";
import { createAccountAction } from "./account-action.svelte";
import { chooseDraft } from "./account-docs";
import type { Spare } from "./account-docs";
import { createPictureUploads } from "./account-pictures";
import { checkDraft } from "./check";
import type { DraftStorage } from "./draft.svelte";
import { zipSite } from "./site-zip";

const SAVE_DELAY_MS = 3000;
const PDF =
  "Publishing a PDF comes later. Use a link to your CV for now.";

const readLocal = async (who: string | undefined) =>
  (await readAccountDraft(who)).unwrapOr(undefined);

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
  let review = $state<{ runs: boolean; notice: string | null }>();
  let github = $state.raw<GithubIdentity>({ state: "none" });
  let saving = $state<"saved" | "saving" | "failed">("saved");
  let trouble = $state<string>();
  let addressProblem = $state<{ address: string; message: string }>();
  const action = createAccountAction(() => {
    trouble = undefined;
  });
  let spares = $state.raw<Array<Spare>>([]);
  let refused = $state(false);
  let deletion = $state<"expired" | "deleted" | { message: string }>();
  let savesPaused = false;
  let accountDeleted = false;
  /** Documents that our server holds. */
  let stored: SiteDocuments | undefined;
  // stays after a session ends, or a guest could see this draft.
  let owner: string | undefined;
  let revision = 0;
  let latest: SiteDocuments | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  // one save at a time, or our own revisions would collide.
  let turn: Promise<unknown> = Promise.resolve();
  const upload = createPictureUploads();

  const keep = (docs: SiteDocuments, unsaved: boolean) =>
    writeAccountDraft(owner, { docs, revision, unsaved });

  async function save(
    who: string,
    docs: SiteDocuments,
    publishing: boolean,
  ): Promise<Result<undefined, Trouble>> {
    if (docs.profile.cv?.startsWith("data:") === true) {
      return err({ status: 400, message: PDF });
    }
    const ready = await upload(who, docs, publishing);
    if (ready.isErr()) {
      return err(ready.error);
    }
    const res = await saveSite(who, ready.value, revision);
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
      if (savesPaused) {
        return false;
      }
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
    review = { runs: value.runs, notice: value.notice };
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
      if (accountDeleted) {
        return ResultAsync.fromSafePromise(Promise.resolve());
      }
      latest = docs;
      if (!savesPaused && status === "member" && owner !== undefined) {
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
    // whether this person looks after our whole service.
    get runs() {
      return status === "member" && review?.runs === true;
    },
    get notice() {
      return review?.notice ?? null;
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
    get deletion() {
      return deletion;
    },
    download: (docs: SiteDocuments) =>
      action.run("Preparing your download…", async () => {
        if (owner === undefined) {
          return;
        }
        latest ??= docs;
        if (!(await settle(owner))) {
          return;
        }
        const res = await readAccount(owner);
        if (res.isErr()) {
          trouble = res.error.message;
        } else if (res.value.docs === null) {
          trouble = "Your site has no saved draft yet.";
        } else {
          const { docs, address } = res.value;
          const { problems } = checkDraft(docs);
          const { value: msg } = problems.values().next();
          const file =
            msg === undefined
              ? await zipSite(docs, fetchFile)
              : err(msg);
          if (file.isOk()) {
            offerFile(file.value, `${address ?? "my-site"}.zip`);
          }
          trouble = file.isErr() ? file.error : undefined;
        }
      }),
    remove: () =>
      action.run("Deleting account…", async () => {
        const who = owner;
        if (who === undefined) {
          return false;
        }
        savesPaused = true;
        clearTimeout(timer);
        await turn;
        const res = await deleteUser(who);
        if (res.isErr()) {
          savesPaused = false;
          if (latest !== undefined && latest !== stored) {
            plan(who, latest);
          }
          const { status, code, message } = res.error;
          deletion =
            status === 400 && code === "SESSION_EXPIRED"
              ? "expired"
              : { message };
          return false;
        }
        accountDeleted = true;
        await forgetAccountDraft(who);
        deletion = "deleted";
        return true;
      }),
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
          if (review !== undefined) {
            review.notice = null;
          }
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
