<script lang="ts">
  import type { SiteDocuments } from "#lib/content/site.ts";
  import Glyph from "./Glyph.svelte";
  import { spotOf } from "./spots";
  import type { Spot } from "./spots";

  interface Props {
    /** What is wrong, by its place in a draft. */
    problems: Map<string, string>;
    docs: SiteDocuments;
    onfix: (spot: Spot) => void;
  }

  let { problems, docs, onfix }: Props = $props();
  const uid = $props.id();
  let list: HTMLElement;
  const rows = $derived(
    [...problems].map(([key, text]) => ({
      key,
      text,
      spot: spotOf(key, docs),
    })),
  );
</script>

<button class="open shaped" type="button" popovertarget={uid}>
  {problems.size} to fix <Glyph name="chevron" />
</button>
<div bind:this={list} id={uid} popover="auto">
  <h2>
    {problems.size === 1 ? "One thing" : `${problems.size} things`} to fix
  </h2>
  <p>Your page shows its last good version until then.</p>
  <ul>
    {#each rows as { key, text, spot } (key)}
      <li>
        <button
          type="button"
          onclick={() => {
            list.hidePopover();
            onfix(spot);
          }}
        >
          <b>{spot.label}</b>
          <span>{text}</span>
          <u>Take me there</u>
        </button>
      </li>
    {/each}
  </ul>
</div>

<style>
  .open {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    min-block-size: var(--touch-size);
    padding-inline: var(--space-3) var(--space-2);
    background: var(--color-problem);
    color: var(--color-page);
    font-weight: 600;
    white-space: nowrap;
  }

  [popover] {
    inset: auto;
    position-area: block-end span-inline-end;
    position-try-fallbacks: flip-inline;
    overflow: auto;
    inline-size: min(100vi - 2 * var(--space-3), var(--panel-width));
    max-block-size: 70dvh;
    margin: var(--space-2) 0;
    border: var(--line-width) solid var(--color-line);
    border-radius: var(--corner-large);
    padding: var(--space-4) 0 0;
    background: var(--color-raised);
    color: var(--color-ink);
    white-space: normal;
    overscroll-behavior: contain;
  }

  @media (width < 22.5em) {
    .open {
      --glyph-size: var(--small-glyph-size);

      padding-inline: var(--space-1);
      white-space: normal;
    }
  }

  h2 {
    font: 600 var(--font-group)/1.2 var(--font-heading);
  }

  h2,
  p {
    padding-inline: var(--space-4);
  }

  p {
    padding-block: var(--space-1) var(--space-3);
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  li {
    border-block-start: var(--line-width) solid var(--color-line);
  }

  li button {
    display: grid;
    gap: var(--space-1);
    inline-size: 100%;
    padding: var(--space-3) var(--space-4);
    text-align: start;
  }

  b {
    overflow-wrap: anywhere;
  }

  span {
    color: var(--color-problem);
    font-size: var(--font-note);
  }

  u {
    color: var(--color-soft);
    font-size: var(--font-note);
    text-underline-offset: var(--space-1);
  }

  li button:focus-visible {
    background: var(--color-focus);
  }

  @media (width < 56.25em) {
    .open {
      padding-inline: var(--space-3);
    }

    .open :global(svg) {
      display: none;
    }
  }

  @media (hover: hover) and (pointer: fine) {
    li button:hover {
      background: var(--color-focus);
    }
  }
</style>
