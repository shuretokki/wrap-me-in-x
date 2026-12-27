<script lang="ts">
  import type { SiteDocuments } from "#lib/content/site.ts";
  import type { Account } from "./account.svelte";
  import AddressText from "./AddressText.svelte";
  import Button from "./Button.svelte";
  import ButtonGroup from "./ButtonGroup.svelte";
  import LinkActions from "./LinkActions.svelte";
  import OfflineConfirm from "./OfflineConfirm.svelte";
  import PublishForm from "./PublishForm.svelte";
  import PublishStatus from "./PublishStatus.svelte";
  import Sheet from "./Sheet.svelte";
  import StatusDot from "./StatusDot.svelte";

  let {
    account,
    docs,
    problems,
  }: {
    account: Account;
    docs: SiteDocuments;
    problems: number;
  } = $props();
  let sheet: ReturnType<typeof Sheet>;
  let editing = $state(false);
  let offline: ReturnType<typeof OfflineConfirm>;
  const busy = $derived(account.action.working !== undefined);
</script>

{#if account.live !== undefined}
  <AddressText pages={account.pages} address={account.address} />
  <StatusDot state="live" text="Live" />
  <PublishStatus {account} {problems} />
{:else}
  {#if account.status !== "member"}<h3>Sign in to publish</h3>{/if}
  {#if account.status === "member" && account.address === ""}
    <h3>Choose your address</h3>
  {/if}
  <PublishForm {account} {docs} {problems} showOffline />
{/if}

{#if account.status === "member" && account.address !== ""}
  <ButtonGroup>
    {#if account.live !== undefined}
      <LinkActions url={account.live} />
    {/if}
    <Button
      onclick={(e) => {
        editing = true;
        sheet.show(e.currentTarget);
      }}>Change address</Button
    >
    {#if account.live !== undefined}
      <Button
        kind="danger"
        off={busy}
        onclick={(e) => offline.show(e.currentTarget)}
      >
        Take page offline
      </Button>
    {/if}
  </ButtonGroup>
{/if}

<p class="hint">
  Search engines can find your page. We ask AI companies to train only
  on a short summary with your name and bio.
</p>

<Sheet
  bind:this={sheet}
  title="Choose your address"
  locked={busy}
  onclose={() => {
    editing = false;
  }}
>
  {#if editing}
    <PublishForm
      {account}
      {docs}
      {problems}
      onpublished={() => sheet.close()}
    />
  {/if}
</Sheet>
<OfflineConfirm
  bind:this={offline}
  onaction={() => void account.takeDown()}
/>

<style>
  h3 {
    margin: 0;
    font-size: var(--text-body);
  }

  .hint {
    color: var(--color-soft);
    font-size: var(--font-note);
  }
</style>
