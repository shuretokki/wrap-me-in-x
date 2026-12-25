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
} from "../boundary/account";
import type { Trouble } from "../boundary/account";
import {
  forgetAccountDraft,
  readAccountDraft,
  writeAccountDraft,
} from "../boundary/drafts";
import { wholePicture } from "../boundary/picture-file";
import type { Picture } from "../lib/content/schema";
import type { SiteDocuments } from "../lib/content/site";
import {
  chooseDraft,
  localPictures,
  putPicturePaths,
} from "./account-docs";
import type { DraftStorage } from "./draft.svelte";

const SAVE_DELAY_MS = 3000;
const PICTURE_PX = 1536;
const PDF =
  "Publishing a PDF comes later. Use a link to your CV for now.";

const readLocal = async (who: string | undefined) =>
  (await readAccountDraft(who)).unwrapOr(undefined);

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
  let saving = $state<"saved" | "saving" | "failed">("saved");
  let trouble = $state<string>();
  let spare = $state.raw<SiteDocuments>();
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
  ): Promise<Result<undefined, Trouble>> {
    if (docs.profile.cv?.startsWith("data:") === true) {
      return err({ status: 400, message: PDF });
    }
    const ready = await upload(who, docs);
    if (ready.isErr()) {
      return err(ready.error);
    }
    const res = await saveSite(who, ready.value, revision);
    if (res.isErr()) {
      return err(res.error);
    }
    ({ revision } = res.value);
    await keep(latest ?? docs, latest !== docs);
    return ok(undefined);
  }

  function store(who: string, docs: SiteDocuments) {
    clearTimeout(timer);
    saving = "saving";
    const run = turn.then(async () => {
      const res = await save(who, docs);
      saving = res.isOk() ? "saved" : "failed";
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
      readLocal(undefined),
      readAccount(),
    ]);
    if (res.isErr()) {
      status = "guest";
      trouble =
        res.error.status === 401 ? undefined : res.error.message;
      return guest?.docs;
    }
    const { value } = res;
    ({ owner, revision, published, pages } = value);
    address = value.address ?? "";
    const mine = await readLocal(value.owner);
    const { docs: saved } = value;
    const next = chooseDraft({ mine, guest, saved, revision });
    ({ spare } = next);
    latest = next.docs;
    if (next.docs !== undefined && next.fresh) {
      await keep(next.docs, true);
      plan(value.owner, next.docs);
    }
    if (guest !== undefined && spare === undefined) {
      await forgetAccountDraft(undefined);
    }
    status = "member";
    return next.docs;
  }

  // everything somebody typed is safe on our server after this.
  async function settle(who: string) {
    clearTimeout(timer);
    await turn;
    return (
      saving === "saved" || latest === undefined || store(who, latest)
    );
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
    get status() {
      return status;
    },
    get address() {
      return address;
    },
    get published() {
      return published;
    },
    get pages() {
      return pages;
    },
    get saving() {
      return saving;
    },
    get trouble() {
      return trouble;
    },
    async signIn() {
      const res = await startSignIn();
      trouble = res.isErr() ? res.error.message : undefined;
      if (res.isOk()) {
        location.assign(res.value.url);
      }
    },
    // a second draft to choose about, if any.
    get spare() {
      return spare;
    },
    // let go of a second draft, after somebody chose.
    async dropSpare() {
      spare = undefined;
      await forgetAccountDraft(undefined);
      if (latest !== undefined) {
        await keep(latest, saving !== "saved");
      }
    },
    async signOut() {
      if (owner === undefined || !(await settle(owner))) {
        return;
      }
      const res = await endSession();
      trouble = res.isErr() ? res.error.message : undefined;
      if (res.isOk()) {
        await forgetAccountDraft(owner);
        location.reload();
      }
    },
    async publish(wanted: string, docs: SiteDocuments) {
      latest = docs;
      if (owner === undefined || !(await store(owner, docs))) {
        return;
      }
      const res = await publishSite(owner, wanted);
      trouble = res.isErr() ? res.error.message : undefined;
      if (res.isOk()) {
        address = wanted.trim().toLowerCase();
        published = true;
      }
    },
    async takeDown() {
      if (owner === undefined) {
        return;
      }
      const res = await takeDownSite(owner);
      trouble = res.isErr() ? res.error.message : undefined;
      published = res.isErr() && published;
    },
  };
}

export type Account = ReturnType<typeof createAccount>;
