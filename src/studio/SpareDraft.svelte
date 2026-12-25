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

  async function choose(other: boolean) {
    const { spare } = account;
    if (spare === undefined) {
      return;
    }
    const docs = other ? spare.docs : draft.docs;
    if ((await account.decide(docs, spare)) && other) {
      draft.change("account!", docs);
    }
  }
</script>

<Dialog
  bind:this={dialog}
  title="You have two drafts"
  action="Use the other one"
  stay="Keep this one"
  onstay={() => void choose(false)}
  onaction={() => void choose(true)}
>
  {account.spare?.from === "mine"
    ? "This site changed on another device. This browser also holds changes that were never saved."
    : "We opened the site from your account. This browser also holds a draft made without signing in."}
  If you keep this one, the other draft is removed.
</Dialog>
