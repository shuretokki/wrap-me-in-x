<script lang="ts">
  import { siteOrigin } from "#boundary/origin.ts";
  import { serviceJsonLd } from "#lib/content/crawl.ts";
  import share from "./share.png";

  const NAME = "Wrap me in X";
  const SHARE_WIDTH = 1200;
  const SHARE_HEIGHT = 630;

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
    {#if path === "/"}
      <svelte:element this={"script"} type="application/ld+json">
        {serviceJsonLd(NAME, origin)}</svelte:element
      >
    {/if}
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content={NAME} />
    <meta property="og:url" content={`${origin}${path}`} />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    <meta property="og:image" content={`${origin}${share}`} />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content={SHARE_WIDTH.toString()} />
    <meta
      property="og:image:height"
      content={SHARE_HEIGHT.toString()}
    />
    <meta
      property="og:image:alt"
      content="Wrap me in X in pixel letters, inside a ring of portfolios"
    />
    <meta name="twitter:card" content="summary_large_image" />
  {/if}
</svelte:head>
