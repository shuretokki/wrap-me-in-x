<script lang="ts">
  import "@fontsource-variable/inter";
  import { page } from "$app/state";
  import { studioErrorCopy } from "#lib/components/missing-copy.ts";
  import MissingPage from "#lib/components/MissingPage.svelte";

  const copy = $derived(studioErrorCopy(page.status));
</script>

<svelte:head>
  <title>{copy.title} · Wrap me in X</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<MissingPage
  title={copy.title}
  message={copy.message}
  href={copy.retry ? page.url.href : "/"}
  label={copy.action}
/>
