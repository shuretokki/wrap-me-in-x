<script lang="ts">
  import type { SiteDocuments } from "#lib/content/site.ts";
  import type { Account } from "./account.svelte";
  import Field from "./Field.svelte";

  interface Props {
    account: Account;
    docs: SiteDocuments;
    /** How many things a visitor could not use yet. */
    problems: number;
  }

  let { account, docs, problems }: Props = $props();
  const uid = $props.id();
  let dialog: HTMLDialogElement;
  let typed = $state<string>();
  let working = $state<string>();
  let sure = $state(false);
  const address = $derived(typed ?? account.address);
  const host = $derived(
    account.pages === "" ? "" : new URL(account.pages).host,
  );
  const live = $derived(
    account.published ? `${account.pages}/${account.address}` : "",
  );

  /** Open this dialog above our studio. */
  export function show() {
    sure = false;
    dialog.showModal();
  }

  async function run(text: string, action: () => Promise<void>) {
    // a second press must not start it twice.
    if (working === undefined) {
      working = text;
      await action();
      working = undefined;
      sure = false;
    }
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby={uid}
  onclick={(e) => {
    if (e.target === dialog) {
      dialog.close();
    }
  }}
>
  <div class="card">
    {#if account.status === "member"}
      <h2 id={uid}>
        {account.published ? "Your page is live" : "Publish your page"}
      </h2>
      <Field
        label="Address"
        name="address"
        prefix={`${host}/`}
        placeholder="robin"
        maxlength={30}
        value={address}
        problem={account.trouble}
        hint="3 to 30 letters, digits and hyphens."
        onchange={(val) => {
          typed = val;
        }}
      />
      <p role="status">
        {#if working !== undefined}
          {working}
        {:else if problems > 0}
          {problems === 1
            ? "One thing needs a fix first."
            : `${problems} things need a fix first.`}
        {:else if account.published}
          <a
            href={live}
            target="_blank"
            rel="external noopener noreferrer"
          >
            Open your page
          </a>
        {:else}
          Everybody with this address can see it.
        {/if}
      </p>
      <button
        class="main shaped"
        type="button"
        aria-disabled={problems > 0 || working !== undefined}
        onclick={() => {
          if (problems === 0) {
            void run("Publishing…", () =>
              account.publish(address, docs),
            );
          }
        }}>{account.published ? "Update page" : "Publish"}</button
      >
      <div class="quiet">
        {#if account.published}
          <button
            class="shaped"
            type="button"
            onclick={() => {
              if (sure) {
                void run("Taking it down…", account.takeDown);
              } else {
                sure = true;
              }
            }}>{sure ? "Sure?" : "Take down"}</button
          >
        {/if}
        <button
          class="shaped"
          type="button"
          onclick={() => void run("Signing out…", account.signOut)}
          >{account.refused ? "Leave anyway" : "Sign out"}</button
        >
        <button
          class="shaped"
          type="button"
          onclick={() => dialog.close()}>Close</button
        >
      </div>
    {:else}
      <h2 id={uid}>Sign in to publish</h2>
      <p>Your draft stays in this browser while you sign in.</p>
      <p role="status">{working ?? account.trouble ?? ""}</p>
      <button
        class="main shaped"
        type="button"
        onclick={() => void run("Opening GitHub…", account.signIn)}
        >Continue with GitHub</button
      >
      <div class="quiet">
        <button
          class="shaped"
          type="button"
          onclick={() => dialog.close()}>Close</button
        >
      </div>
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

  p {
    min-block-size: 1lh;
    color: var(--color-soft);
  }

  a {
    color: var(--color-ink);
    text-decoration: underline;
  }

  .quiet {
    display: grid;
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
    gap: var(--space-2);
  }

  button {
    min-block-size: var(--touch-size);
    background: var(--color-line);
    font-weight: 600;
  }

  button:focus-visible {
    text-decoration: underline var(--line-width);
    text-underline-offset: var(--space-1);
  }

  .main {
    background: var(--color-ink);
    color: var(--color-page);
  }

  .main[aria-disabled="true"] {
    opacity: 0.35;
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
