<script lang="ts">
  import { tick } from "svelte";
  import type { SiteDocuments } from "#lib/content/site.ts";
  import type { Account } from "./account.svelte";
  import AccountSignIn from "./AccountSignIn.svelte";
  import AddressText from "./AddressText.svelte";
  import Button from "./Button.svelte";
  import LinkActions from "./LinkActions.svelte";
  import PublishStatus from "./PublishStatus.svelte";
  import StatusDot from "./StatusDot.svelte";

  let {
    account,
    docs,
    problems,
    onpublished,
    showOffline = false,
  }: {
    account: Account;
    docs: SiteDocuments;
    problems: number;
    onpublished?: () => void;
    showOffline?: boolean;
  } = $props();

  let typed = $state<string>();
  let actions = $state<HTMLDivElement>();
  let form = $state<HTMLFormElement>();
  let attempted = $state(false);
  const change = $derived(onpublished !== undefined);
  const busy = $derived(account.action.working !== undefined);
  const address = $derived(
    typed ?? account.addressProblem?.address ?? account.address,
  );
  const editing = $derived(
    change ||
      account.address === "" ||
      typed !== undefined ||
      account.addressProblem !== undefined,
  );
  const blocked = $derived(problems > 0 || busy);
  const canRetry = $derived(
    attempted && !blocked && account.trouble !== undefined,
  );
  const problem = $derived(
    account.addressProblem?.address === address
      ? account.addressProblem.message
      : undefined,
  );
  const action = $derived.by(() => {
    if (change) {
      return "Publish at this address";
    }
    if (account.published) {
      return "Publish changes";
    }
    return account.address === "" ? "Publish" : "Publish again";
  });

  async function publish(e: SubmitEvent) {
    e.preventDefault();
    if (blocked) {
      return;
    }
    const wanted = address;
    attempted = true;
    if (editing) {
      typed = wanted;
    }
    await account.publish(wanted, docs);
    if (
      account.live === undefined ||
      account.address !== wanted.trim().toLowerCase() ||
      account.addressProblem !== undefined ||
      account.trouble !== undefined
    ) {
      return;
    }
    typed = undefined;
    attempted = false;
    await tick();
    onpublished?.();
    actions?.querySelector("a")?.focus();
  }
</script>

{#if account.status !== "member"}
  <AccountSignIn {account} forPublish />
{:else if !editing && !account.changed && account.live !== undefined}
  <AddressText pages={account.pages} address={account.address} />
  <div class="actions" bind:this={actions}>
    <LinkActions url={account.live} />
  </div>
  <PublishStatus {account} {problems} />
{:else}
  <form bind:this={form} onsubmit={(e) => void publish(e)}>
    <AddressText
      pages={account.pages}
      {address}
      {problem}
      readonly={busy}
      onchange={editing
        ? (val) => {
            typed = val;
          }
        : undefined}
    />
    {#if change}
      <p>
        {#if account.address !== ""}Your old link stops working.
        {/if}
        This also publishes your latest changes.
      </p>
    {:else if account.address === ""}
      <p>Anyone with this link can see your page.</p>
    {:else if showOffline}
      <StatusDot state="offline" text="Offline" />
    {/if}
    <PublishStatus
      {account}
      {problems}
      retry={canRetry ? () => form?.requestSubmit() : undefined}
    />
    {#if !canRetry}
      <Button kind="main" type="submit" off={problems > 0} {busy}>
        {action}
      </Button>
    {/if}
  </form>
{/if}

{#if account.notice !== null && !change}
  <p>We took your page down. Reason: {account.notice}</p>
{/if}

<style>
  form,
  .actions {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
  }

  p {
    color: var(--color-soft);
    font-size: var(--font-note);
  }
</style>
