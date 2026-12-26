<script lang="ts">
  import type { Account } from "./account.svelte";

  let { account }: { account: Account } = $props();
</script>

<p>Your draft stays in this browser while you sign in.</p>
<p role="status">{account.action.working ?? account.trouble ?? ""}</p>
<button
  class="slim"
  type="button"
  aria-disabled={account.action.working !== undefined}
  onclick={() => void account.signIn()}
>
  Continue with GitHub
</button>

<style>
  p {
    color: var(--color-soft);
  }

  p:empty {
    display: none;
  }

  button {
    --fill: var(--color-ink);

    color: var(--color-page);
  }

  [aria-disabled="true"] {
    opacity: 0.35;
  }
</style>
