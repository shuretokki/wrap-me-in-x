<script lang="ts">
  import type { Site } from "#lib/content/schema.ts";

  interface Props {
    site: Site;
    /** Live address without a path, when a build knows it. */
    origin: string | undefined;
    title: string;
    description: string;
    /** Path of this page, or nothing for one that has no address. */
    path?: string;
  }

  let { site, origin, title, description, path }: Props = $props();
  const { banner } = $derived(site.profile);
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
    <meta property="og:site_name" content={site.profile.name} />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    <meta property="og:image" content={`${origin}${banner.src}`} />
    <meta property="og:image:width" content={banner.width.toString()} />
    <meta
      property="og:image:height"
      content={banner.height.toString()}
    />
    <meta
      property="og:image:alt"
      content={`Banner of ${site.profile.name}`}
    />
    <meta name="twitter:card" content="summary_large_image" />
  {/if}
</svelte:head>
