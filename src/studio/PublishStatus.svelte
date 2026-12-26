<script lang="ts">
  import type { Account } from "./account.svelte";

  let {
    account,
    problems,
  }: {
    account: Account;
    problems: number;
  } = $props();
</script>

<p role="status">
  {#if account.action.working !== undefined}
    {account.action.working}
  {:else if problems > 0}
    {problems === 1
      ? "One thing needs a fix first."
      : `${problems} things need a fix first.`}
  {:else if account.trouble !== undefined}
    {account.trouble}
  {/if}
</p>

<style>
  p {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  p:empty {
    position: absolute;
  }
</style>
