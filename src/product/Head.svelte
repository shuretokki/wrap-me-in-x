<script lang="ts">
  import { siteOrigin } from "#boundary/origin.ts";

  interface Props {
    title: string;
    description: string;
    /** Path of this page, or nothing for one that has no address. */
    path?: string;
  }

  let { title, description, path }: Props = $props();
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  {#if path === undefined}
    <meta name="robots" content="noindex" />
  {:else if siteOrigin !== undefined}
    <link rel="canonical" href={`${siteOrigin}${path}`} />
    <meta property="og:type" content="website" />
    <meta property="og:url" content={`${siteOrigin}${path}`} />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
  {/if}
</svelte:head>
