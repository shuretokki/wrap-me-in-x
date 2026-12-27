<script lang="ts">
  import { siteOrigin } from "#boundary/origin.ts";

  interface Props {
    title: string;
    description: string;
    /** Path of this page, or nothing for one that has no address. */
    path?: string;
    /** Live address without a path. */
    origin?: string | undefined;
  }

  let {
    title,
    description,
    path,
    origin = siteOrigin,
  }: Props = $props();
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  {#if path === undefined}
    <meta name="robots" content="noindex" />
  {:else if origin !== undefined}
    <link rel="canonical" href={`${origin}${path}`} />
    <meta property="og:type" content="website" />
    <meta property="og:url" content={`${origin}${path}`} />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
  {/if}
</svelte:head>
