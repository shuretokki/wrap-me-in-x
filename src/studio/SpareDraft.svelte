<script lang="ts">
  import type { Account } from "./account.svelte";
  import Dialog from "./Dialog.svelte";
  import type { Draft } from "./draft.svelte";

  let { account, draft }: { account: Account; draft: Draft } = $props();
  let dialog: ReturnType<typeof Dialog>;

  $effect(() => {
    if (account.spare !== undefined) {
      dialog.show();
    }
  });
</script>

<Dialog
  bind:this={dialog}
  title="You have two drafts"
  action="Use the other one"
  stay="Keep this one"
  onstay={() => void account.dropSpare()}
  onaction={() => {
    const { spare } = account;
    if (spare !== undefined) {
      void account
        .dropSpare()
        .then(() => draft.change("account!", spare));
    }
  }}
>
  We opened the site from your account. This browser also holds a draft
  that was never saved there. If you keep this one, the other draft is
  removed.
</Dialog>
