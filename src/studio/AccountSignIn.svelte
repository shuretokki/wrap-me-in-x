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
<a href="/privacy" rel="external">Privacy</a>

<style>
  p {
    color: var(--color-soft);
  }

  p:empty {
    display: none;
  }

  a {
    display: grid;
    min-block-size: var(--touch-size);
    align-content: center;
    justify-self: start;
    color: var(--color-ink);
    text-decoration: underline;
  }

  button {
    --fill: var(--color-ink);

    color: var(--color-page);
  }

  [aria-disabled="true"] {
    opacity: 0.35;
  }
</style>
