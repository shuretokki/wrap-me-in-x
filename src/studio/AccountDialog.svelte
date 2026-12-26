<script lang="ts">
  import type { SiteDocuments } from "#lib/content/site.ts";
  import type { Account } from "./account.svelte";
  import PublishForm from "./PublishForm.svelte";
  import Sheet from "./Sheet.svelte";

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
  let showing = $state(false);
  const title = $derived.by(() => {
    if (account.status !== "member") {
      return "Sign in to publish";
    }
    if (account.address === "") {
      return "Choose your address";
    }
    if (!account.published) {
      return "Publish again";
    }
    return account.changed || account.addressProblem !== undefined
      ? "Publish changes"
      : "Your page is live";
  });

  /**
   * Show publishing controls for this account.
   *
   * @param from - Control that opened this dialog, if known.
   * @returns Nothing.
   */
  export function show(from?: HTMLElement) {
    showing = true;
    sheet.show(from);
  }
</script>

<Sheet
  bind:this={sheet}
  {title}
  locked={account.action.working !== undefined}
  onclose={() => {
    showing = false;
  }}
>
  {#if showing}<PublishForm {account} {docs} {problems} />{/if}
</Sheet>
