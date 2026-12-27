<script lang="ts">
  import type { Account } from "./account.svelte";
  import Message from "./Message.svelte";

  let {
    account,
    problems,
    retry,
  }: {
    account: Account;
    problems: number;
    retry?: (() => void) | undefined;
  } = $props();
</script>

<div aria-live="polite">
  {#if account.action.working !== undefined}
    <Message text={account.action.working} />
  {:else if problems > 0}
    <Message
      text={problems === 1
        ? "One thing needs a fix first."
        : `${problems} things need a fix first.`}
    />
  {:else if account.trouble !== undefined}
    <Message
      text={account.trouble}
      problem
      action={retry === undefined
        ? undefined
        : { label: "Try again", run: retry }}
    />
  {:else if account.changed && account.live !== undefined}
    <Message
      text="Changes waiting"
      note="Visitors can't see them yet."
    />
  {/if}
</div>

<style>
  div:empty {
    position: absolute;
  }
</style>
