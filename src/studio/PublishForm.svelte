<script lang="ts">
  import type { SiteDocuments } from "#lib/content/site.ts";
  import type { Account } from "./account.svelte";
  import AccountSignIn from "./AccountSignIn.svelte";
  import Field from "./Field.svelte";

  let {
    account,
    docs,
    problems,
    inDialog = false,
  }: {
    account: Account;
    docs: SiteDocuments;
    problems: number;
    inDialog?: boolean;
  } = $props();

  let typed = $state<string>();
  let sure = $state(false);
  const address = $derived(typed ?? account.address);
  const prefix = $derived(`${URL.parse(account.pages)?.host ?? ""}/`);
  const busy = $derived(account.action.working !== undefined);
  const blocked = $derived(problems > 0 || busy);
  const problem = $derived(
    account.addressProblem?.address === address
      ? account.addressProblem.message
      : undefined,
  );

  function publish() {
    if (!blocked) {
      sure = false;
      void account.publish(address, docs);
    }
  }

  function takeDown() {
    if (busy) {
      return;
    }
    if (sure) {
      sure = false;
      void account.takeDown();
    } else {
      sure = true;
    }
  }
</script>

{#if account.status === "member"}
  {#if account.notice !== null}
    <p>We took your page down. Reason: {account.notice}</p>
  {/if}
  <Field
    label="Address"
    name="address"
    {prefix}
    placeholder="robin"
    maxlength={30}
    value={address}
    {problem}
    hint="3 to 30 letters, digits and hyphens."
    onchange={(val) => {
      typed = val;
    }}
  />
  {#if !inDialog}
    <p>{account.published ? "Published" : "Not published"}</p>
  {/if}
  <p role="status">
    {#if account.action.working !== undefined}
      {account.action.working}
    {:else if problems > 0}
      {problems === 1
        ? "One thing needs a fix first."
        : `${problems} things need a fix first.`}
    {:else if account.trouble !== undefined}
      {account.trouble}
    {:else if inDialog && !account.published}
      Everybody with this address can see it.
    {/if}
  </p>
  {#if account.live !== undefined}
    <a
      href={account.live}
      target="_blank"
      rel="external noopener noreferrer">Open your page</a
    >
  {/if}
  <button
    class="main slim"
    type="button"
    aria-disabled={blocked}
    onclick={publish}
    >{account.published ? "Update page" : "Publish"}</button
  >
  {#if !inDialog && account.published}
    <button
      class="danger slim"
      type="button"
      aria-disabled={busy}
      onclick={takeDown}>{sure ? "Sure?" : "Take down"}</button
    >
  {/if}
{:else}
  {#if !inDialog}<h3>Sign in to publish</h3>{/if}
  <AccountSignIn {account} />
{/if}

{#if !inDialog}
  <p class="hint">
    Search engines can find your page. We ask AI companies to train only
    on a short summary with your name and bio.
  </p>
{/if}

<style>
  p {
    color: var(--color-soft);
  }

  p:empty {
    display: none;
  }

  .hint {
    font-size: var(--font-note);
  }

  a {
    display: grid;
    min-block-size: var(--touch-size);
    align-content: center;
    justify-self: start;
    color: var(--color-ink);
    text-decoration: underline;
  }

  .main {
    --fill: var(--color-ink);

    color: var(--color-page);
  }

  .danger {
    color: var(--color-problem);
  }

  [aria-disabled="true"] {
    opacity: 0.35;
  }
</style>
