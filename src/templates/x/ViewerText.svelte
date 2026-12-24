<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    /** Name of an open project. */
    name: string | undefined;
    children: Snippet;
  }

  const LONG_NAME = 32;
  let { name, children }: Props = $props();
  let heading: HTMLDivElement;
  let about: HTMLDivElement;

  /**
   * Find both parts that move while a picture opens.
   *
   * @returns Box around a title, and a box around its description.
   */
  export function parts() {
    return { heading, about };
  }
</script>

<div class="text">
  <div
    bind:this={heading}
    class={["title", { long: (name?.length ?? 0) > LONG_NAME }]}
  >
    {#if name !== undefined}<h2 id="viewer-title">{name}</h2>{/if}
  </div>
  <div bind:this={about} class="about">{@render children()}</div>
</div>

<style>
  /* one height for every project keeps our buttons in place. */
  .text {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    block-size: var(--view-text-height);
    min-inline-size: 0;
    max-inline-size: 100%;
  }

  .text > * {
    pointer-events: auto;
  }

  .title {
    overflow: clip;
    inline-size: fit-content;
    max-inline-size: 100%;
    max-block-size: 2.8em;
    padding-inline: var(--space-4);
    background: var(--color-page);
    font: 600 var(--font-view-title)/1.4 var(--font-heading);
    font-variant-ligatures: none;
    overflow-wrap: anywhere;
    transform-origin: 0 0;
  }

  .long {
    max-block-size: 4.2em;
    font-size: var(--font-profile);
  }

  h2 {
    font: inherit;
  }

  .about {
    overflow: auto;
    overscroll-behavior: contain;
    padding: 0 var(--space-6) var(--space-4) var(--space-4);
    background: var(--color-page);
    touch-action: pan-y pinch-zoom;
  }

  @media (orientation: landscape) and (height < 30em) {
    .text {
      grid-area: text;
      align-content: end;
      block-size: auto;
    }

    .title {
      font-size: var(--font-profile);
    }
  }
</style>
