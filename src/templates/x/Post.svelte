<script lang="ts">
  import { resolve } from "$app/paths";
  import { shortDay } from "#lib/content/day.ts";
  import { isGithub, linkLabel } from "#lib/content/links.ts";
  import { readPlayer } from "#lib/content/player.ts";
  import { postName } from "#lib/content/post-name.ts";
  import type { Profile, Site } from "#lib/content/schema.ts";
  import Compare from "./Compare.svelte";
  import CopyButton from "./CopyButton.svelte";
  import Icon from "./Icon.svelte";
  import MiniAvatar from "./MiniAvatar.svelte";
  import { playOnEnter } from "./play";
  import Player from "./Player.svelte";
  import PostFacts from "./PostFacts.svelte";
  import RollText from "./RollText.svelte";
  import Tile from "./Tile.svelte";

  interface Props {
    entry: Site["work"][number];
    author: Profile;
    onopen: (picture: number) => void;
    first?: boolean;
    pinned?: boolean;
    playable?: boolean;
    threadHref?: string | undefined;
    continues?: boolean;
    linkEntry?: Site["work"][number];
  }

  const SHOWN = 4;
  const TALL_RATIO = 0.9;
  const WIDE_RATIO = 1.2;
  let {
    entry,
    author,
    onopen,
    first = false,
    pinned = false,
    playable = true,
    threadHref,
    continues = false,
    linkEntry = entry,
  }: Props = $props();
  const shown = $derived(entry.pictures.slice(0, SHOWN));
  const [before, after] = $derived(shown);
  const comparison = $derived(
    entry.compare === true && shown.length === 2,
  );
  const plain = $derived(shown.length === 0 || comparison);
  const headingText = $derived(entry.title?.trim() || undefined);
  const name = $derived(postName(entry));
  const linkName = $derived(postName(linkEntry));
  const headingId = $props.id();
  const player = $derived(readPlayer(entry.player ?? ""));
  /** Shape of a single picture, close to its own. */
  const shape = $derived.by(() => {
    const [only, second] = entry.pictures;
    if (only === undefined || second !== undefined) {
      return "wide";
    }
    const ratio = only.width / only.height;
    if (ratio < TALL_RATIO) {
      return "tall";
    }
    return ratio < WIDE_RATIO ? "square" : "wide";
  });
  const tiles: Array<ReturnType<typeof Tile>> = [];
  let compare = $state<ReturnType<typeof Compare>>();
  let heading = $state<HTMLElement>();

  /**
   * Find a button for one of this post's pictures.
   *
   * @param picture - Position of a picture in this post.
   * @returns Its button, or our last one for a picture that did not
   * fit.
   */
  export function pictureButton(picture: number) {
    if (comparison) {
      return compare?.button();
    }
    return tiles[Math.min(picture, shown.length - 1)]?.button();
  }

  /**
   * Find this post's title on its pictures.
   *
   * @returns Heading element over a thumbnail, when present.
   */
  export function title() {
    return plain ? undefined : heading;
  }
</script>

<article
  class={{ continues }}
  data-work-id={entry.id}
  aria-labelledby={headingText === undefined ? undefined : headingId}
  aria-label={headingText === undefined ? name : undefined}
>
  {#if pinned}
    <p class="pinned"><Icon name="pinned" /> Pinned</p>
  {/if}
  <MiniAvatar src={author.avatar.src} />
  <div class="body">
    <div class="words">
      <p class="by">
        <b>{author.name}</b>
        <span>
          @{author.handle}
          {#if entry.date !== undefined}
            <time datetime={entry.date}>· {shortDay(entry.date)}</time>
          {/if}
        </span>
      </p>
      {#if headingText !== undefined && plain}
        <h2 class="plain" id={headingId}>{headingText}</h2>
      {/if}
      {#if entry.text !== undefined}
        <p class="text">{entry.text}</p>
      {/if}
      <PostFacts {entry} />
    </div>
    {#if player !== undefined && entry.player !== undefined}
      <div class="media">
        {#key `${entry.player}:${playable}`}
          <Player
            address={entry.player}
            title={name}
            {player}
            {playable}
          />
        {/key}
      </div>
    {/if}
    {#if comparison && before !== undefined && after !== undefined}
      <div class="art comparison">
        <Compare
          bind:this={compare}
          {before}
          {after}
          {name}
          shows={entry.shows}
          onopen={() => onopen(0)}
        />
      </div>
    {:else if shown.length > 0}
      <div class={["art shaped large", shape, { first }]}>
        <div class={["tiles", { several: shown.length > 1 }]}>
          {#each shown as picture, idx (idx)}
            <Tile
              bind:this={tiles[idx]}
              {picture}
              shows={entry.shows}
              label={shown.length === 1
                ? `Open ${name}`
                : `Open ${name}, picture ${idx + 1}`}
              more={idx === SHOWN - 1
                ? entry.pictures.length - SHOWN
                : 0}
              onopen={() => onopen(idx)}
            />
          {/each}
        </div>
        {#if headingText !== undefined}
          <h2 id={headingId} bind:this={heading}>{headingText}</h2>
        {/if}
      </div>
    {/if}
    {#if linkEntry.links.length > 0}
      <div class="actions">
        {#each linkEntry.links as link, idx (idx)}
          <a
            href={link.url}
            rel="external"
            aria-label={`${linkLabel(link)}: ${linkName}`}
            {@attach playOnEnter}
          >
            <span class="trail">
              <Icon name={isGithub(link) ? "github" : "external"} />
              <span class="word"
                ><RollText text={linkLabel(link)} /></span
              >
            </span>
          </a>
        {/each}
        {#if linkEntry.stars !== undefined && linkEntry.stars > 0}
          <span class="stars">
            <Icon name="star" />
            <b>{linkEntry.stars}</b>
            <span class="visually-hidden">
              GitHub {linkEntry.stars === 1 ? "star" : "stars"}
            </span>
          </span>
        {/if}
        <CopyButton
          text={linkEntry.links[0]?.url ?? ""}
          label="Copy link"
          name={`Copy link to ${linkName}`}
        />
      </div>
    {/if}
    {#if threadHref !== undefined && entry.steps?.length}
      {#if threadHref === ""}
        <a
          class="thread"
          href={resolve("/post/[id]", {
            id: encodeURIComponent(entry.id),
          })}
        >
          Show thread, {entry.steps.length} more
        </a>
      {:else}
        <a class="thread" href={threadHref} rel="external">
          Show thread, {entry.steps.length} more
        </a>
      {/if}
    {/if}
  </div>
</article>

<style>
  article {
    display: grid;
    container: post / inline-size;
    grid-template-columns: var(--mini-avatar-size) minmax(0, 1fr);
    column-gap: var(--space-3);
    padding: var(--space-3) var(--space-4) var(--space-1);
    border-block-end: var(--line-width) solid var(--color-line);
  }

  article:not(:has(.actions)) {
    padding-block-end: var(--space-4);
  }

  .continues {
    position: relative;
    border-block-end: 0;
  }

  .continues::after {
    position: absolute;

    /* an open end would stretch this box over every column. */
    grid-column: 1 / 2;
    justify-self: center;
    inset-block: var(--space-thread-start) var(--space-thread-end);
    inline-size: var(--line-width);
    background: var(--color-line);
    content: "";
  }

  .thread {
    display: flex;
    align-items: center;
    min-block-size: var(--touch-size);
    color: var(--color-accent);
  }

  @container post (inline-size < 20.75em) {
    .body:has(.media) {
      display: contents;
    }

    .body > :is(.words, .art, .actions, .thread) {
      grid-column: 2;
    }

    .media {
      grid-column: 1 / -1;
    }
  }

  .by {
    line-height: 1.35;
  }

  .pinned {
    display: flex;
    grid-column: 2;
    align-items: center;
    gap: var(--space-1);
    margin-block-end: var(--space-1);
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  .by span,
  .actions {
    color: var(--color-soft);
  }

  time {
    white-space: nowrap;
  }

  .text {
    text-wrap: pretty;
  }

  .art {
    position: relative;
    container-type: inline-size;
    aspect-ratio: 16 / 10;
    margin-block-start: var(--space-3);
  }

  .square,
  .wide.first {
    aspect-ratio: 1;
  }

  .comparison {
    aspect-ratio: auto;
  }

  .tall {
    inline-size: 80%;
    aspect-ratio: 3 / 4;
  }

  .tiles {
    display: grid;
    gap: var(--space-1);
    inline-size: 100%;
    block-size: 100%;
  }

  .several {
    grid-template-columns: 1fr 1fr;
  }

  .tiles > :global(:first-child:nth-last-child(3)) {
    grid-row: span 2;
  }

  .art h2 {
    position: absolute;
    background: var(--color-page);
    pointer-events: none;
    inset-inline-start: 0;
    inset-block-end: 0;
    max-inline-size: 100%;
    padding-inline: var(--space-3);
    box-shadow: var(--shadow-paper);
    font: 600 var(--font-post-title)/1.4 var(--font-heading);
    font-variant-ligatures: none;
    overflow-wrap: anywhere;
  }

  .plain {
    margin-block: var(--space-2) var(--space-1);
    font: 600 var(--font-plain-title)/1.25 var(--font-heading);
    text-wrap: balance;
    overflow-wrap: anywhere;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    column-gap: var(--space-4);
    margin-block-start: var(--space-1);
  }

  .actions :is(a, .stars, :global(button)) {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    min-block-size: var(--touch-size);
    padding-inline: var(--space-1);
    color: inherit;
    text-decoration: none;
  }

  .actions a {
    overflow-wrap: anywhere;
  }

  @media (hover: hover) and (pointer: fine) {
    .actions :is(a, :global(button)):hover,
    .art:hover h2 {
      color: var(--color-accent);
    }
  }
</style>
