<script lang="ts">
  import type { Picture } from "../content/schema";
  import type { Readable } from "svelte/store";
  import { inkPicture } from "../ink/ink";
  import type { Zoom } from "../ink/zoom";

  interface Props {
    picture: Picture;
    eager?: boolean;
    toggle?: string;
    decorative?: boolean;
    zoom?: Readable<Zoom | undefined>;
    onready?: () => void;
  }

  let {
    picture,
    eager = false,
    toggle,
    decorative = false,
    zoom,
    onready,
  }: Props = $props();
  let printable = $state(true);
  const paint = $derived(
    inkPicture({
      colorToggle: toggle !== undefined,
      darkInk: decorative,
      onUnavailable: () => {
        printable = false;
        onready?.();
      },
      onPrint: onready,
      zoom,
    }),
  );
  let colour = $state(false);
</script>

{#snippet layers()}
  <img
    src={picture.src}
    alt={picture.alt}
    width={picture.width}
    height={picture.height}
    loading="eager"
    fetchpriority={eager ? undefined : "low"}
    decoding="async"
  />
  <canvas aria-hidden="true" {@attach paint}></canvas>
{/snippet}

{#if toggle !== undefined}
  <button
    class={["picture", { tinted: printable }]}
    type="button"
    aria-label={toggle}
    aria-pressed={colour || !printable}
    disabled={!printable}
    onclick={() => {
      colour = !colour;
    }}
  >
    {@render layers()}
  </button>
{:else}
  <span class={["picture", { tinted: printable, decorative }]}>
    {@render layers()}
  </span>
{/if}

<style>
  .picture {
    position: relative;
    display: block;
    overflow: hidden;
    inline-size: 100%;
    block-size: 100%;
  }

  img,
  canvas {
    display: block;
    inline-size: 100%;
    block-size: 100%;
  }

  img {
    object-fit: cover;
    image-rendering: pixelated;
  }

  .tinted {
    isolation: isolate;
    background: var(--color-picture-base);
  }

  .tinted img {
    filter: grayscale(1);
    mix-blend-mode: screen;
  }

  .decorative {
    background: none;
  }

  .decorative img {
    opacity: 0;
  }

  .tinted img:has(+ :global([data-printed])) {
    filter: none;
    mix-blend-mode: normal;
    opacity: 0;
  }

  canvas {
    position: absolute;
    inset: 0;
    pointer-events: none;
    color: var(--color-print-ink);
    background-color: var(--color-page);
    visibility: hidden;
  }

  .picture :global([data-printed]) {
    visibility: visible;
  }
</style>
