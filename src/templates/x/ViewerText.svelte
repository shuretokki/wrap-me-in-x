<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    /** Name of an open project. */
    name: string | undefined;
    children: Snippet;
  }

  let { name, children }: Props = $props();
  let textBar: HTMLDivElement;

  export function bar() {
    return textBar;
  }
</script>

<div bind:this={textBar} class="text">
  {#if name !== undefined}<h2>{name}</h2>{/if}
  {@render children()}
</div>

<style>
  /* one height for every project keeps our buttons in place. */
  .text {
    block-size: var(--view-text-height);
    min-inline-size: 0;
    overflow: auto;
    overscroll-behavior: contain;
    padding-block: var(--space-2) var(--space-4);
    padding-inline: var(--space-4) var(--space-6);
    background: var(--color-page);
    touch-action: pan-y pinch-zoom;
    pointer-events: auto;
  }

  h2 {
    font: 600 var(--font-post-title)/1.25 var(--font-heading);
    overflow-wrap: anywhere;
  }

  @media (orientation: landscape) and (height < 30em) {
    .text {
      grid-area: text;
      block-size: 100%;
    }
  }
</style>
