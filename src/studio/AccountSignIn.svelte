<script lang="ts">
  import type { Account } from "./account.svelte";
  import Button from "./Button.svelte";
  import ListRow from "./ListRow.svelte";

  let {
    account,
    forPublish = false,
  }: {
    account: Account;
    forPublish?: boolean;
  } = $props();
</script>

{#if forPublish}
  <ListRow
    name="Your draft is safe"
    note="It stays in this browser"
    icon="pencil"
  />
{:else}
  <p>Your draft stays in this browser while you sign in.</p>
{/if}
<p role="status">{account.action.working ?? account.trouble ?? ""}</p>
<Button
  kind="main"
  icon={forPublish ? "github" : undefined}
  busy={account.action.working !== undefined}
  --glyph-size="var(--small-glyph-size)"
  onclick={() => void account.signIn()}
>
  Continue with GitHub
</Button>
<a class={forPublish ? "center" : ""} href="/privacy" rel="external"
  >Privacy</a
>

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

  .center {
    justify-self: center;
  }
</style>
