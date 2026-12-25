<script lang="ts">
  import { resolve } from "$app/paths";
  import PageHead from "#lib/components/PageHead.svelte";
  import { postName } from "#lib/content/post-name.ts";
  import type { toSite } from "#lib/content/site.ts";
  import Settings from "./Settings.svelte";
  import Timeline from "./Timeline.svelte";

  type Site = ReturnType<typeof toSite>;
  type Entry = Site["work"][number];

  let {
    site,
    post,
    origin,
    path,
    back,
    playable = true,
  }: {
    site: Site;
    post: Entry;
    origin?: string | undefined;
    path?: string;
    back: string;
    playable?: boolean;
  } = $props();
  const work: Array<Entry> = $derived([
    { ...post, pinned: false, links: [] },
    ...(post.steps ?? []).map((step, i) => ({
      ...step,
      id: `${post.id}-step-${i + 1}`,
      shows: post.shows,
      links: [],
      credits: [],
    })),
  ]);
  const name = $derived(postName(post));
</script>

<PageHead
  {site}
  {origin}
  {path}
  title={`${name} · ${site.profile.name}`}
  description={work.find(({ text }) => text?.trim())?.text ?? name}
  picture={work.find((el) => el.pictures.length)?.pictures[0] ??
    site.profile.avatar}
/>

<Timeline site={{ ...site, work }} thread={post} {playable}>
  {#snippet threadHeader()}
    <header>
      {#if back === ""}
        <a href={resolve("/")}>Back</a>
      {:else}
        <a href={back} rel="external">Back</a>
      {/if}
      <h1>Post</h1>
      <Settings />
    </header>
  {/snippet}
</Timeline>

<style>
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-block-end: var(--line-width) solid var(--color-line);
    padding-inline: var(--space-4);
  }

  a {
    display: grid;
    place-items: center;
    min-inline-size: var(--touch-size);
    min-block-size: var(--touch-size);
    color: var(--color-accent);
  }

  h1 {
    font: 600 var(--font-name-bar)/1.2 var(--font-heading);
  }
</style>
