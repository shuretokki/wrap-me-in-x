<script lang="ts">
  import { onMount } from "svelte";
  import type { Snippet } from "svelte";
  import type { GithubSnapshot } from "#boundary/github-snapshot.ts";
  import {
    setAvatarEffect,
    setPictureEffect,
  } from "#lib/components/effect.ts";
  import InkPicture from "#lib/components/InkPicture.svelte";
  import { profileNumbers } from "#lib/content/counts.ts";
  import { shortDay } from "#lib/content/day.ts";
  import { linkLabel } from "#lib/content/links.ts";
  import { postName } from "#lib/content/post-name.ts";
  import type { Site } from "#lib/content/schema.ts";
  import { orderWork, stepPost } from "#lib/content/work-order.ts";
  import { setIconSet } from "#lib/icons/style.ts";
  import { calm, watchMovementPreference } from "#lib/motion.ts";
  import { smoothWheel } from "#lib/scroll.ts";
  import Background from "./Background.svelte";
  import Footer from "./Footer.svelte";
  import NameBar from "./NameBar.svelte";
  import Post from "./Post.svelte";
  import PostFacts from "./PostFacts.svelte";
  import ProfileHeader from "./ProfileHeader.svelte";
  import Tabs from "./Tabs.svelte";
  import type { Tab, View } from "./Tabs.svelte";
  import Tile from "./Tile.svelte";
  import Viewer from "./Viewer.svelte";

  interface Props {
    site: Site;
    view?: View;
    preview?: boolean;
    playable?: boolean;
    calendarPath?: string | undefined;
    hosted?: boolean;
    snapshot?: GithubSnapshot | null | undefined;
    loaded?: boolean;
    threadHref?: (entry: Site["work"][number]) => string;
    thread?: Site["work"][number];
    threadHeader?: Snippet;
  }

  let {
    site,
    view = $bindable("work"),
    preview = false,
    playable = true,
    calendarPath,
    hosted = false,
    snapshot,
    loaded = false,
    threadHref,
    thread,
    threadHeader,
  }: Props = $props();
  const github = $derived(
    site.profile.githubTab?.shown === true
      ? site.profile.github
      : undefined,
  );
  const views = $derived.by(() => {
    const list: Array<Tab> = [
      { id: "work", label: site.profile.workLabel ?? "Work" },
      { id: "media", label: "Media" },
    ];
    if (github !== undefined && github !== "") {
      list.push({ id: "github", label: "GitHub" });
    }
    return list;
  });
  const active = $derived(
    views.some(({ id }) => id === view) ? view : "work",
  );
  let arrived = $state(false);
  let fits = $state(true);
  let follows = $state(false);
  const work = $derived(
    orderWork(site.work).map((row) => {
      const step = thread ? undefined : row.entry.steps?.[0];
      return { ...row, step: step && stepPost(row.entry, step, 0) };
    }),
  );
  // one list for our viewer, whichever tab opens it.
  const pictures = $derived(
    work
      .flatMap(({ entry, step }, i) => {
        const row = [{ entry, post: i * 2 }];
        if (active === "work" && step !== undefined) {
          row.push({ entry: step, post: i * 2 + 1 });
        }
        return row;
      })
      .flatMap(({ entry, post }) =>
        entry.pictures.map((picture, idx) => ({
          entry,
          post,
          picture,
          idx,
          key: `${entry.id}:${idx}`,
        })),
      ),
  );
  const count = $derived.by(() => {
    if (active === "github") return "GitHub";
    const total = active === "media" ? pictures.length : work.length;
    const word = active === "media" ? "picture" : "post";
    return `${total} ${word}${total === 1 ? "" : "s"}`;
  });
  const travels = $derived(
    site.topBar === "name" && !$calm && follows && fits,
  );
  let tabs = $state<ReturnType<typeof Tabs>>();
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
    return active === "media"
      ? tiles[idx]?.button()
      : el && posts[el.post]?.pictureButton(el.idx);
  }

  onMount(() => watchMovementPreference(site.startsPaused));
  onMount(smoothWheel);
  onMount(() => {
    follows = CSS.supports("animation-timeline: scroll()");
  });

  setPictureEffect(() => site.pictures);
  setIconSet(() => site.icons);
  setAvatarEffect(() => site.avatar);
</script>

<Background background={site.background} />
<main
  class="timeline"
  id={thread === undefined ? undefined : "content"}
>
  {#if thread !== undefined}
    {@render threadHeader?.()}
    {@render postsAndLinks()}
    {@render footer()}
  {:else}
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
      tabs={views}
      view={active}
      onselect={(next) => {
        view = next;
      }}
    >
      {#if active === "github" && github !== undefined}
        {#key github}
          <!-- most visitors never open this tab, so its code waits. -->
          {#await import("./GithubTab.svelte") then mod}
            <mod.default
              user={github}
              names={site.profile.githubTab?.projects}
              {preview}
              {calendarPath}
              {hosted}
              {snapshot}
              {loaded}
            />
          {:catch}
            <div class="empty">
              <h2>This tab did not load</h2>
              <p>Reload this page to try again.</p>
            </div>
          {/await}
        {/key}
      {:else if (active === "media" ? pictures : work).length === 0}
        <div class="empty">
          <h2>
            {active === "media"
              ? "No pictures yet"
              : "Nothing here yet"}
          </h2>
          <p>
            {active === "media"
              ? "Pictures from posts will show here."
              : "New posts will show here."}
          </p>
        </div>
      {:else if active === "media"}
        <div class="grid">
          {#each pictures as { entry, picture, idx, key }, i (key)}
            {const name = $derived(postName(entry))}
            <div class="art shaped large">
              <Tile
                bind:this={tiles[i]}
                {picture}
                shows={entry.shows}
                label={entry.pictures.length === 1
                  ? `Open ${name}`
                  : `Open ${name}, picture ${idx + 1}`}
                onopen={() => viewer.open(i)}
              />
            </div>
          {/each}
        </div>
      {:else}
        {@render postsAndLinks()}
      {/if}
      {@render footer()}
    </Tabs>
  {/if}
</main>

{#snippet postsAndLinks()}
  {#each work as { entry, pinned, step }, i (entry.id)}
    {const post = $derived(i * 2)}
    {const continues = $derived(
      step !== undefined ||
        (thread !== undefined && i < work.length - 1),
    )}
    <div data-work-id={entry.id}>
      <Post
        bind:this={posts[post]}
        {entry}
        {pinned}
        {continues}
        author={site.profile}
        first={thread === undefined && i === 0}
        {playable}
        linkEntry={continues ? entry : (thread ?? entry)}
        onopen={(idx) => open(post, idx)}
      />
      {#if step !== undefined}
        {const count = $derived((entry.steps?.length ?? 0) - 1)}
        {const href = $derived(
          count > 0 ? threadHref?.(entry) : undefined,
        )}
        <Post
          bind:this={posts[post + 1]}
          entry={step}
          author={site.profile}
          more={href === undefined
            ? undefined
            : { id: entry.id, count, href }}
          onopen={(idx) => open(post + 1, idx)}
        />
      {/if}
    </div>
  {/each}
{/snippet}

{#snippet footer()}
  {#if site.footer !== undefined}
    <Footer profile={site.profile} footer={site.footer} />
  {/if}
{/snippet}

<Viewer
  bind:this={viewer}
  length={pictures.length}
  project={(idx) => pictures[idx]?.post ?? 0}
  name={(idx) => postName(pictures[idx]?.entry)}
  titled={(idx) => Boolean(pictures[idx]?.entry.title?.trim())}
  ratio={(idx) => {
    const { width, height } = pictures[idx]?.picture ?? {
      width: 1,
      height: 1,
    };
    return width / height;
  }}
  {thumbnail}
  ceiling={() => tabs?.bottom() ?? 0}
>
  {#snippet picture(idx, onready)}
    {const el = $derived(pictures[idx])}
    {#if el !== undefined}
      {#key el.picture.src}
        <InkPicture
          picture={el.picture}
          shows={el.entry.shows}
          toggle={`Show ${postName(el.entry)} in full colour`}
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
        <PostFacts {entry} />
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
    position: relative;
    aspect-ratio: 1;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-1);
    padding: var(--space-1);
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
