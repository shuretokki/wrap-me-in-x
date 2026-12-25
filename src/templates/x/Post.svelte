<script lang="ts">
  import { shortDay } from "../../lib/content/day";
  import { isGithub, linkLabel } from "../../lib/content/links";
  import { readPlayer } from "../../lib/content/player";
  import type { Profile, Site } from "../../lib/content/schema";
  import CopyButton from "./CopyButton.svelte";
  import Icon from "./Icon.svelte";
  import MiniAvatar from "./MiniAvatar.svelte";
  import { playOnEnter } from "./play";
  import PostFacts from "./PostFacts.svelte";
  import Player from "./Player.svelte";
  import RollText from "./RollText.svelte";
  import Tile from "./Tile.svelte";

  interface Props {
    entry: Site["work"][number];
    author: Profile;
    onopen: (picture: number) => void;
    first?: boolean;
    pinned?: boolean;
    playable?: boolean;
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
  }: Props = $props();
  const shown = $derived(entry.pictures.slice(0, SHOWN));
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
  let heading = $state<HTMLElement>();

  /**
   * Find a button for one of this post's pictures.
   *
   * @param picture - Position of a picture in this post.
   * @returns Its button, or our last one for a picture that did not
   * fit.
   */
  export function pictureButton(picture: number) {
    return tiles[Math.min(picture, shown.length - 1)]?.button();
  }

  /**
   * Find this post's title on its pictures.
   *
   * @returns Title element, or undefined without pictures.
   */
  export function title() {
    return shown.length > 0 ? heading : undefined;
  }
</script>

<article data-work-id={entry.id}>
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
      {#if shown.length === 0}
        <h2 class="plain" bind:this={heading}>{entry.title}</h2>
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
            title={entry.title}
            {player}
            {playable}
          />
        {/key}
      </div>
    {/if}
    {#if shown.length > 0}
      <div class={["art shaped large", shape, { first }]}>
        <div class={["tiles", { several: shown.length > 1 }]}>
          {#each shown as picture, idx (idx)}
            <Tile
              bind:this={tiles[idx]}
              {picture}
              shows={entry.shows}
              label={shown.length === 1
                ? `Open ${entry.title}`
                : `Open ${entry.title}, picture ${idx + 1}`}
              more={idx === SHOWN - 1
                ? entry.pictures.length - SHOWN
                : 0}
              onopen={() => onopen(idx)}
            />
          {/each}
        </div>
        <h2 bind:this={heading}>{entry.title}</h2>
      </div>
    {/if}
    {#if entry.links.length > 0}
      <div class="actions">
        {#each entry.links as link, idx (idx)}
          <a
            href={link.url}
            rel="external"
            aria-label={`${linkLabel(link)}: ${entry.title}`}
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
        {#if entry.stars !== undefined && entry.stars > 0}
          <span class="stars">
            <Icon name="star" />
            <b>{entry.stars}</b>
            <span class="visually-hidden">
              GitHub {entry.stars === 1 ? "star" : "stars"}
            </span>
          </span>
        {/if}
        <CopyButton
          text={entry.links[0]?.url ?? ""}
          label="Copy link"
          name={`Copy link to ${entry.title}`}
        />
      </div>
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

  @container post (inline-size < 20.75em) {
    .body:has(.media) {
      display: contents;
    }

    .body > :is(.words, .art, .actions) {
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
    margin-block-end: calc(-1 * var(--space-2));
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
