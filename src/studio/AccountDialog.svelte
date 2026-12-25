<script lang="ts">
  import { tick } from "svelte";
  import type { SiteDocuments } from "#lib/content/site.ts";
  import type { Account } from "./account.svelte";
  import PublishForm from "./PublishForm.svelte";

  interface Props {
    account: Account;
    docs: SiteDocuments;
    /** How many things a visitor could not use yet. */
    problems: number;
  }

  let { account, docs, problems }: Props = $props();
  const uid = $props.id();
  let dialog: HTMLDialogElement;
  let showing = $state(false);

  /**
   * Open this dialog once its controls can receive focus.
   *
   * @returns A promise that resolves after this dialog opens.
   */
  export function show() {
    showing = true;
    return tick().then(() => dialog.showModal());
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby={uid}
  onclose={() => {
    showing = dialog.open;
  }}
  onclick={(e) => {
    if (e.target === dialog) {
      dialog.close();
    }
  }}
>
  <div class="card">
    <h2 id={uid}>
      {#if account.status !== "member"}
        Sign in to publish
      {:else if account.published}
        Your page is live
      {:else}
        Publish your page
      {/if}
    </h2>
    {#if showing}
      <PublishForm {account} {docs} {problems} inDialog />
      <button class="slim" type="button" onclick={() => dialog.close()}
        >Close</button
      >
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
    gap: var(--space-4);
    border-radius: var(--corner-large);
    padding: var(--space-5);
    background: var(--color-raised);
  }

  h2 {
    font: 600 var(--font-group) / 1.2 var(--font-heading);
  }

  button {
    --fill: var(--color-line);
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
