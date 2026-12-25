<script lang="ts">
  import { createAccount } from "../../../studio/account.svelte";
  import { emptySite } from "../../../studio/start";
  import Studio from "../../../studio/Studio.svelte";
  import "../../../studio/density.css";
  import "../../../studio/theme.css";

  const account = createAccount();
  const start = emptySite("Your name");
</script>

<svelte:head>
  <title>Studio</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<Studio {start} {account} />

<style>
  :global(:root, body) {
    overflow: hidden;
    overscroll-behavior: none;
  }
</style>
