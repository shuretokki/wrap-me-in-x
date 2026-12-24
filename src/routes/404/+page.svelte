<script lang="ts">
  import PageHead from "../../lib/components/PageHead.svelte";
  import KeyLink from "../../templates/x/KeyLink.svelte";
  import PlainPage from "../../templates/x/PlainPage.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<PageHead
  site={data.site}
  origin={data.origin}
  title={`Page not found · ${data.site.profile.name}`}
  description="Nothing lives at this address."
/>

<PlainPage site={data.site}>
  <p class="code" aria-hidden="true">404</p>
  <h1>Page not found</h1>
  <p>Nothing lives at this address. It may have moved.</p>
  <div><KeyLink href="/" text="Go home" /></div>
</PlainPage>

<style>
  .code {
    color: var(--color-picture);
    font: 600 var(--font-code)/0.8 var(--font-heading);
  }
</style>
