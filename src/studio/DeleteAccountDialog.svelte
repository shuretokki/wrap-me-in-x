<script lang="ts">
  import { tick } from "svelte";
  import type { SiteDocuments } from "#lib/content/site.ts";
  import type { Account } from "./account.svelte";
  import { confirmsDelete } from "./delete-confirmation";
  import Field from "./Field.svelte";
  import Glyph from "./Glyph.svelte";
  import ListRow from "./ListRow.svelte";

  let { account, docs }: { account: Account; docs: SiteDocuments } =
    $props();
  const uid = $props.id();
  let dialog: HTMLDialogElement;
  let trigger: HTMLElement | undefined;
  let text = $state("");
  let removing = $state(false);
  const busy = $derived(account.action.working !== undefined);
  const done = $derived(account.deletion === "deleted");
  const expired = $derived(account.deletion === "expired");
  const word = $derived(account.address || "delete");
  const ready = $derived(
    !busy && confirmsDelete(text, account.address),
  );
  const problem = $derived(
    typeof account.deletion === "object"
      ? account.deletion.message
      : "",
  );

  /**
   * Open confirmation and remember where to return focus.
   *
   * @param from - Button that opened confirmation.
   */
  export function show(from: HTMLElement) {
    trigger = from;
    text = "";
    dialog.showModal();
  }

  function close() {
    if (!removing) {
      dialog.close();
    }
  }

  function closed() {
    if (done) {
      location.reload();
    } else {
      trigger?.focus();
    }
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (!ready || expired) {
      return;
    }
    removing = true;
    try {
      await account.remove();
      await tick();
      dialog.querySelector<HTMLButtonElement>("[data-next]")?.focus();
    } finally {
      removing = false;
    }
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby={uid}
  onclose={closed}
  oncancel={(e) => {
    if (removing) {
      e.preventDefault();
    }
  }}
  onclick={(e) => {
    if (e.target === dialog) {
      close();
    }
  }}
>
  <div class="card">
    {#if done}
      <div class="head"><h2 id={uid}>Your account is deleted.</h2></div>
      <div class="content">
        <button class="slim" type="button" data-next onclick={close}>
          Back to studio
        </button>
      </div>
    {:else}
      <div class="head">
        <h2 id={uid}>Delete your account?</h2>
        <button
          class="close"
          type="button"
          aria-label="Cancel"
          aria-disabled={removing}
          onclick={close}
        >
          <Glyph name="close" />
        </button>
      </div>
      <div class="content">
        <ul aria-label="What goes">
          <li>
            <ListRow
              name="Page, pictures and draft"
              note="You can’t undo this"
              icon="trash"
            />
          </li>
          <li>
            <ListRow
              name="Our access to GitHub"
              note="We ask GitHub to remove it"
              icon="github"
            />
          </li>
          {#if account.address !== ""}
            <li>
              <ListRow
                name={account.address}
                note="Nobody can use it for 30 days"
                icon="globe"
              />
            </li>
          {/if}
        </ul>
        <button
          class="slim"
          type="button"
          aria-disabled={busy}
          onclick={() => void account.download(docs)}
        >
          Download my site first
        </button>
        {#if expired}
          <p role="status">Sign in again first, then delete.</p>
          <button
            class="slim"
            type="button"
            data-next
            aria-disabled={busy}
            onclick={() => void account.signIn()}
          >
            Continue with GitHub
          </button>
        {:else}
          <form onsubmit={(e) => void submit(e)}>
            <Field
              label={`Type ${word} to confirm`}
              name="confirm-delete"
              placeholder={word}
              value={text}
              onchange={(val) => {
                text = val;
              }}
            />
            <button
              class="slim remove"
              type="submit"
              aria-disabled={!ready}
            >
              Delete account
            </button>
          </form>
        {/if}
        <p role="status">
          {account.action.working ?? (problem || account.trouble || "")}
        </p>
      </div>
    {/if}
  </div>
</dialog>

<style>
  dialog {
    inline-size: min(100%, var(--frame-card-narrow-max-width));
    border: 0;
    padding: var(--space-3);
    background: none;
    color: inherit;
  }

  dialog::backdrop {
    background: var(--color-veil);
  }

  .card {
    border: var(--line-width) solid var(--color-line);
    border-radius: var(--space-6);
    background: var(--color-page);
  }

  .head {
    display: flex;
    align-items: center;
    min-block-size: var(--space-name-bar);
    padding-inline: var(--space-4) var(--space-2);
  }

  h2 {
    flex: 1;
    font: 600 var(--font-group) / 1.2 var(--font-heading);
  }

  .close {
    display: grid;
    flex: none;
    place-items: center;
    inline-size: var(--touch-size);
    block-size: var(--touch-size);
    border-radius: var(--corner-control);
  }

  .content {
    display: grid;
    gap: var(--space-4);
    padding: var(--space-2) var(--space-4) var(--space-5);
  }

  li + li {
    border-block-start: var(--line-width) solid var(--color-line);
  }

  form {
    display: grid;
    gap: var(--space-4);
  }

  p {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  .remove {
    --fill: var(--color-problem);

    color: var(--color-page);
  }

  [aria-disabled="true"] {
    opacity: 0.35;
  }

  p:empty {
    display: none;
  }

  @media (width < 56.25em) {
    dialog {
      inline-size: 100%;
      max-inline-size: none;
      margin-block-end: 0;
    }
  }
</style>
