<script lang="ts">
  import { resolve } from "$app/paths";
  import PageHead from "#lib/components/PageHead.svelte";
  import { postName } from "#lib/content/post-name.ts";
  import type { toSite } from "#lib/content/site.ts";
  import { stepPost } from "#lib/content/work-order.ts";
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
    picture,
    playable = true,
  }: {
    site: Site;
    post: Entry;
    origin?: string | undefined;
    path?: string;
    back: string;
    picture?: Site["profile"]["banner"] | undefined;
    playable?: boolean;
  } = $props();
  const work: Array<Entry> = $derived([
    { ...post, pinned: false, links: [] },
    ...(post.steps ?? []).map((step, i) => stepPost(post, step, i)),
  ]);
  const name = $derived(postName(post));
</script>

<PageHead
  {site}
  {origin}
  {path}
  title={`${name} · ${site.profile.name}`}
  description={work.find(({ text }) => text?.trim())?.text ?? name}
  {picture}
/>

<Timeline site={{ ...site, work }} thread={post} {playable}>
  {#snippet threadHeader()}
    <header>
      {#if back === ""}
        <a href={resolve("/")}
          >Back<span class="visually-hidden"> to profile</span></a
        >
      {:else}
        <a href={back} rel="external"
          >Back<span class="visually-hidden"> to profile</span></a
        >
      {/if}
      <h1>Post</h1>
      <Settings privacy={site.privacy} />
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
