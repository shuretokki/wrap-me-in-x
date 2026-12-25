<script module lang="ts">
  export const SHOWN = 4;
</script>

<script lang="ts">
  import type { Site } from "#lib/content/schema.ts";
  import Tile from "./Tile.svelte";

  interface Props {
    entry: Site["work"][number];
    name: string;
    /** Whether all pictures share one row below a player. */
    joined: boolean;
    onopen: (idx: number) => void;
  }

  let { entry, name, joined, onopen }: Props = $props();
  const shown = $derived(entry.pictures.slice(0, SHOWN));
  const tiles: Array<ReturnType<typeof Tile>> = [];

  /**
   * Find a button for one of these pictures.
   *
   * @param idx - Position of a picture in its post.
   * @returns Its button, or our last one for a picture that did not
   * fit.
   */
  export function button(idx: number) {
    return tiles[Math.min(idx, shown.length - 1)]?.button();
  }
</script>

<div
  class={[
    "tiles",
    joined ? "joined" : "own",
    { several: shown.length > 1 },
  ]}
>
  {#each shown as picture, idx (idx)}
    <Tile
      bind:this={tiles[idx]}
      {picture}
      shows={entry.shows}
      label={shown.length === 1
        ? `Open ${name}`
        : `Open ${name}, picture ${idx + 1}`}
      more={idx === SHOWN - 1 ? entry.pictures.length - SHOWN : 0}
      onopen={() => onopen(idx)}
    />
  {/each}
</div>

<style>
  .tiles {
    display: grid;
    gap: var(--space-1);
    inline-size: 100%;
    block-size: 100%;
  }

  .several {
    grid-template-columns: 1fr 1fr;
  }

  .joined {
    grid-template-columns: none;
    grid-auto-columns: 1fr;
    grid-auto-flow: column;
  }

  .own > :global(:first-child:nth-last-child(3)) {
    grid-row: span 2;
  }
</style>
