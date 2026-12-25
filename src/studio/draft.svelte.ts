import type { ResultAsync } from "neverthrow";
import { readDraft, writeDraft } from "#boundary/drafts.ts";
import type { SiteDocuments } from "#lib/content/site.ts";

const SAME_EDIT_MS = 900;
const HISTORY_LIMIT = 100;

type Saving = "saved" | "saving" | "failed";

export interface DraftStorage {
  read: () => ResultAsync<SiteDocuments | undefined, string>;
  write: (docs: SiteDocuments) => ResultAsync<void, string>;
}

// some drafts hold a big footer, which we offered for one day.
function keepKnownFooter(docs: SiteDocuments): SiteDocuments {
  const { footer } = docs.profile;
  if (footer === undefined) {
    return docs;
  }
  const { hidden, title, text, art, image, layout } = footer;
  const known = layout === "centered" ? layout : undefined;
  return {
    ...docs,
    profile: {
      ...docs.profile,
      footer: { hidden, title, text, art, image, layout: known },
    },
  };
}

/**
 * Keep one draft with undo, and save it in this browser.
 *
 * Quick changes to one field count as one step. A field name that
 * ends with "!" always makes a step of its own.
 *
 * @param start - Documents for a visitor without a stored draft.
 * @param storage - Alternate draft reader and writer, if provided.
 * @param prepare - Optional function that cleans restored documents.
 * @returns Current documents and actions that change them.
 */
export function createDraft(
  start: SiteDocuments,
  storage?: DraftStorage,
  prepare?: (docs: SiteDocuments) => SiteDocuments,
) {
  let docs = $state.raw(start);
  let past = $state.raw<Array<SiteDocuments>>([]);
  let future = $state.raw<Array<SiteDocuments>>([]);
  let saving = $state<Saving>("saved");
  let last = { field: "", at: 0 };
  const site = start.profile.links?.[0]?.url ?? start.profile.handle;
  let running = false;

  // save at once, because a closing page drops a save that waits.
  // changes during a running save go into one more save after it.
  async function save() {
    saving = "saving";
    if (running) {
      return;
    }
    running = true;
    let mine: SiteDocuments;
    let ok: boolean;
    do {
      mine = docs;
      const res = await (storage?.write(mine) ??
        writeDraft(site, mine));
      ok = res.isOk();
    } while (docs !== mine);
    running = false;
    saving = ok ? "saved" : "failed";
  }

  function show(next: SiteDocuments) {
    docs = next;
    last = { field: "", at: 0 };
    void save();
  }

  return {
    get docs() {
      return docs;
    },
    get saving() {
      return saving;
    },
    get canUndo() {
      return past.length > 0;
    },
    get canRedo() {
      return future.length > 0;
    },
    // show a stored draft, unless somebody already typed.
    restore: () =>
      (storage?.read() ?? readDraft(site)).map((stored) => {
        if (stored !== undefined && docs === start) {
          const next = keepKnownFooter(stored);
          docs = prepare?.(next) ?? next;
        }
        return docs;
      }),
    change(field: string, next: Partial<SiteDocuments>) {
      const at = Date.now();
      const step = field.endsWith("!") || field !== last.field;
      if (step || at - last.at > SAME_EDIT_MS) {
        past = [...past.slice(1 - HISTORY_LIMIT), docs];
      }
      last = { field, at };
      future = [];
      docs = { ...docs, ...next };
      void save();
    },
    undo() {
      const prev = past.at(-1);
      if (prev !== undefined) {
        future = [docs, ...future];
        past = past.slice(0, -1);
        show(prev);
      }
    },
    redo() {
      const [next, ...rest] = future;
      if (next !== undefined) {
        past = [...past, docs];
        future = rest;
        show(next);
      }
    },
    reset() {
      past = [...past, docs];
      future = [];
      show(start);
    },
  };
}

export type Draft = ReturnType<typeof createDraft>;
