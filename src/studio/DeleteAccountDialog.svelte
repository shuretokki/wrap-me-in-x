<script lang="ts">
  import { tick } from "svelte";
  import type { SiteDocuments } from "#lib/content/site.ts";
  import type { Account } from "./account.svelte";
  import { confirmsDelete } from "./delete-confirmation";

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

{#snippet cancel()}
  <button
    class="slim"
    type="button"
    aria-disabled={removing}
    onclick={close}
  >
    Cancel
  </button>
{/snippet}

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
      <h2 id={uid}>Your account is deleted.</h2>
      <button class="slim" type="button" data-next onclick={close}>
        Back to studio
      </button>
    {:else}
      <h2 id={uid}>Delete your account?</h2>
      <p>
        This deletes your page, pictures and draft. We ask GitHub to
        remove our access. You can’t undo this. If you have a site
        address, nobody can use it for 30 days, including you.
      </p>
      <button
        class="slim"
        type="button"
        aria-disabled={busy}
        onclick={() => void account.download(docs)}
      >
        Download my site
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
        {@render cancel()}
      {:else}
        <form onsubmit={(e) => void submit(e)}>
          <label for={`${uid}-confirm`}>
            Type <strong>{account.address || "delete"}</strong> to confirm
          </label>
          <input
            id={`${uid}-confirm`}
            bind:value={text}
            type="text"
            autocomplete="off"
            autocapitalize="none"
            spellcheck={false}
          />
          <div class="ends">
            {@render cancel()}
            <button
              class="slim remove"
              type="submit"
              aria-disabled={!ready}
            >
              Delete account
            </button>
          </div>
        </form>
      {/if}
      <p role="status">
        {account.action.working ?? (problem || account.trouble || "")}
      </p>
    {/if}
  </div>
</dialog>

<style>
  dialog {
    inline-size: min(100%, var(--dialog-width));
    border: 0;
    padding: var(--space-4);
    background: none;
    color: inherit;
  }

  dialog::backdrop {
    background: var(--color-veil);
  }

  .card {
    display: grid;
    gap: var(--space-3);
    border-radius: var(--corner-large);
    padding: var(--space-5);
    background: var(--color-raised);
  }

  form {
    display: grid;
    gap: var(--space-2);
  }

  h2 {
    font: 600 var(--font-group) / 1.2 var(--font-heading);
  }

  input {
    min-inline-size: 0;
    min-block-size: var(--touch-size);
    border: var(--line-width) solid var(--color-soft);
    border-radius: var(--corner-control);
    padding-inline: var(--space-4);
    background: var(--color-page);
    color: inherit;
    font: inherit;
  }

  button {
    --fill: var(--color-line);
  }

  .ends {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
    margin-block-start: var(--space-2);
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
      padding: var(--space-3);
    }
  }
</style>
