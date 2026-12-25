<script lang="ts">
  import type { Site } from "#lib/content/schema.ts";

  interface Props {
    site: Site;
    /** Live address without a path, when a build knows it. */
    origin: string | undefined;
    title: string;
    description: string;
    json?: string | undefined;
    picture?: Site["profile"]["banner"] | undefined;
    /** Path of this page, or nothing for one that has no address. */
    path?: string | undefined;
  }

  let { site, origin, title, description, path, picture, json }: Props =
    $props();
  const image = $derived(picture ?? site.profile.banner);
  const ext = $derived(image.src.split(".").at(-1)?.toLowerCase());
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  {#if json !== undefined}
    <svelte:element this={"script"} type="application/ld+json">
      {json}</svelte:element
    >
  {/if}
  {#if path === undefined}
    <meta name="robots" content="noindex" />
  {:else if origin !== undefined}
    <link rel="canonical" href={`${origin}${path}`} />
    <meta property="og:type" content="website" />
    <meta property="og:url" content={`${origin}${path}`} />
    <meta property="og:site_name" content={site.profile.name} />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    <meta property="og:image" content={`${origin}${image.src}`} />
    <meta
      property="og:image:type"
      content={`image/${ext === "jpg" ? "jpeg" : ext}`}
    />
    <meta property="og:image:width" content={image.width.toString()} />
    <meta
      property="og:image:height"
      content={image.height.toString()}
    />
    <meta
      property="og:image:alt"
      content={picture === undefined
        ? `Banner of ${site.profile.name}`
        : (picture.alt ?? title)}
    />
    <meta name="twitter:card" content="summary_large_image" />
  {/if}
</svelte:head>
