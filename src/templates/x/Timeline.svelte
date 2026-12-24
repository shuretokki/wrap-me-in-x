<script lang="ts">
  import { resolve } from "$app/paths";
  import { onMount } from "svelte";
  import Background from "./Background.svelte";
  import NameBar from "./NameBar.svelte";
  import {
    setAvatarEffect,
    setPictureEffect,
  } from "../../lib/components/effect";
  import InkPicture from "../../lib/components/InkPicture.svelte";
  import Footer from "./Footer.svelte";
  import Post from "./Post.svelte";
  import Tile from "./Tile.svelte";
  import { linkLabel } from "../../lib/content/links";
  import ProfileHeader from "./ProfileHeader.svelte";
  import Tabs from "./Tabs.svelte";
  import Viewer from "./Viewer.svelte";
  import { calm, watchMovementPreference } from "../../lib/motion";
  import { smoothWheel } from "../../lib/scroll";
  import { profileNumbers } from "../../lib/content/counts";
  import { shortDay } from "../../lib/content/day";
  import type { Site } from "../../lib/content/schema";

  let { site }: { site: Site } = $props();
  let media = $state(false);
  let arrived = $state(false);
  let fits = $state(true);
  let follows = $state(false);
  // one list for our viewer, whichever tab opens it.
  const pictures = $derived(
    site.work.flatMap((entry, post) =>
      entry.pictures.map((picture, idx) => ({
        entry,
        post,
        picture,
        idx,
      })),
    ),
  );
  const count = $derived.by(() => {
    const total = media ? pictures.length : site.work.length;
    return `${total} ${media ? "picture" : "post"}${total === 1 ? "" : "s"}`;
  });
  const travels = $derived(
    site.topBar === "name" && !$calm && follows && fits,
  );
  let viewed = $state<number>();
  let tabs: ReturnType<typeof Tabs>;
  let viewer: ReturnType<typeof Viewer>;
  const posts: Array<ReturnType<typeof Post>> = [];
  const tiles: Array<ReturnType<typeof Tile>> = [];

  function open(post: number, idx: number) {
    viewer.open(
      pictures.findIndex((el) => el.post === post && el.idx === idx),
    );
  }

  function thumbnail(idx: number) {
    const el = pictures[idx];
    return media
      ? tiles[idx]?.button()
      : el && posts[el.post]?.pictureButton(el.idx);
  }

  function title(idx: number) {
    const el = pictures[idx];
    return media || el?.idx !== 0 ? undefined : posts[el.post]?.title();
  }

  onMount(() => watchMovementPreference(site.startsPaused));
  onMount(smoothWheel);
  onMount(() => {
    follows = CSS.supports("animation-timeline: scroll()");
  });

  setPictureEffect(() => site.pictures);
  setAvatarEffect(() => site.avatar);
</script>

<Background background={site.background} />
<main class="timeline">
  <p class="visually-hidden" aria-live="polite">{count}</p>
  {#if site.topBar === "name"}
    <NameBar
      name={site.profile.name}
      avatar={site.profile.avatar.src}
      {count}
      still={!travels}
      {arrived}
    />
  {/if}
  <ProfileHeader
    profile={site.profile}
    effects={site}
    numbers={profileNumbers(site)}
    {count}
    {travels}
    onfit={(single) => {
      fits = single;
    }}
    onarrive={(gone) => {
      arrived = gone;
    }}
  />
  <Tabs
    topBar={site.topBar}
    avatar={site.profile.avatar.src}
    bind:this={tabs}
    {media}
    label={site.profile.workLabel ?? "Work"}
    onselect={(view) => {
      media = view;
    }}
  >
    {#if (media ? pictures : site.work).length === 0}
      <div class="empty">
        <h2>{media ? "No pictures yet" : "Nothing here yet"}</h2>
        <p>
          {media
            ? "Pictures from posts will show here."
            : "New posts will show here."}
        </p>
      </div>
    {:else if media}
      <div class="grid">
        {#each pictures as { entry, picture, idx }, i (`${entry.id}${idx}`)}
          <div class="art notched">
            <Tile
              bind:this={tiles[i]}
              {picture}
              shows={entry.shows}
              label={entry.pictures.length === 1
                ? `Open ${entry.title}`
                : `Open ${entry.title}, picture ${idx + 1}`}
              onopen={() => viewer.open(i)}
            />
          </div>
        {/each}
      </div>
    {:else}
      {#each site.work as entry, i (entry.id)}
        <Post
          bind:this={posts[i]}
          {entry}
          author={site.profile}
          first={i === 0}
          viewed={viewed !== undefined && pictures[viewed]?.post === i}
          onopen={(idx) => open(i, idx)}
        />
      {/each}
    {/if}
    {#if site.footer !== undefined}
      <Footer profile={site.profile} footer={site.footer} />
    {:else}
      <p class="legal"><a href={resolve("/privacy")}>Privacy</a></p>
    {/if}
  </Tabs>
</main>

<Viewer
  bind:this={viewer}
  bind:idx={viewed}
  length={pictures.length}
  project={(idx) => pictures[idx]?.post ?? 0}
  name={(idx) => pictures[idx]?.entry.title ?? ""}
  ratio={(idx) => {
    const { width, height } = pictures[idx]?.picture ?? {
      width: 1,
      height: 1,
    };
    return width / height;
  }}
  {thumbnail}
  {title}
  ceiling={() => tabs.bottom()}
>
  {#snippet picture(idx, onready)}
    {const el = $derived(pictures[idx])}
    {#if el !== undefined}
      {#key el.picture.src}
        <InkPicture
          picture={el.picture}
          shows={el.entry.shows}
          toggle={`Show ${el.entry.title} in full colour`}
          eager
          {onready}
        />
      {/key}
    {/if}
  {/snippet}
  {#snippet details(idx)}
    {const entry = $derived(pictures[idx]?.entry)}
    {#if entry !== undefined}
      <div class="details">
        {#if entry.text !== undefined}<p>{entry.text}</p>{/if}
        <ul>
          {#each entry.links as link, i (i)}
            <li>
              <a href={link.url} rel="external">{linkLabel(link)}</a>
            </li>
          {/each}
          {#each entry.credits as { label, value }, i (i)}
            <li>{label}: {value}</li>
          {/each}
          {#if entry.date !== undefined}
            <li>
              <time datetime={entry.date}>{shortDay(entry.date)}</time>
            </li>
          {/if}
        </ul>
      </div>
    {/if}
  {/snippet}
</Viewer>

<style>
  .timeline {
    position: relative;
    inline-size: min(100%, var(--space-profile-width));
    min-block-size: 100svh;
    margin-inline: auto;
    border-inline: var(--line-width) solid var(--color-line);
    background: var(--color-page);
  }

  .art {
    aspect-ratio: 1;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-1);
    padding: var(--space-1);
  }

  .legal {
    margin-block-start: auto;
    padding: var(--space-4);
  }

  .legal a {
    display: inline-grid;
    align-items: center;
    min-block-size: var(--touch-size);
    color: var(--color-soft);
  }

  .empty {
    padding: var(--space-10) var(--space-6);
    color: var(--color-soft);
    text-align: center;
  }

  .empty h2 {
    color: var(--color-ink);
    font: 600 var(--font-profile)/1.2 var(--font-heading);
  }

  .details p {
    max-inline-size: var(--view-text-width);
    margin-block-start: var(--space-1);
    font-size: var(--font-body);
  }

  .details ul {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-5);
    margin-block-start: var(--space-2);
    color: var(--color-soft);
  }

  .details a {
    color: var(--color-accent);
    overflow-wrap: anywhere;
  }

  @media (width < 40em) {
    .timeline {
      border-inline: 0;
    }
  }
</style>
