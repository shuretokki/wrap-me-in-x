<script lang="ts">
  import { resolve } from "$app/paths";
  import { missingCopy } from "#lib/components/missing-copy.ts";
  import MissingPage from "#lib/components/MissingPage.svelte";
  import Head from "#product/Head.svelte";
</script>

<Head
  title="Page not found · Wrap me in X"
  description="Nothing lives at this address."
/>

<MissingPage
  title={missingCopy.title}
  message={missingCopy.message}
  href={resolve("/")}
  label={missingCopy.action}
/>
