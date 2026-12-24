<script lang="ts">
  import type { Picture, PictureEffect } from "../content/schema";
  import { inkPicture } from "../ink/ink";
  import { PATTERNS } from "../ink/patterns";
  import { getPictureEffect } from "./effect";

  interface Props {
    picture: Picture;
    eager?: boolean;
    toggle?: string;
    decorative?: boolean;
    /** Uses background colours, for a picture behind a page. */
    quiet?: boolean;
    /** Replaces how a site draws its pictures. */
    effect?: PictureEffect;
    onready?: () => void;
  }

  let {
    picture,
    eager = false,
    toggle,
    decorative = false,
    quiet = false,
    effect: own,
    onready,
  }: Props = $props();
  const shared = getPictureEffect();
  const effect = () => own ?? shared();
  let supported = $state(true);
  const printable = $derived(supported && effect().effect === "shader");
  const paint = $derived(
    inkPicture({
      colorToggle: toggle !== undefined,
      darkInk: decorative,
      pixelSize: () => effect().pixelSize,
      pattern: () => PATTERNS.indexOf(effect().pattern),
      onUnavailable: () => {
        supported = false;
        onready?.();
      },
      onPrint: onready,
    }),
  );
  let colour = $state(false);
</script>

{#snippet layers()}
  <img
    src={picture.src}
    alt={picture.alt ?? ""}
    onload={() => {
      if (!printable) onready?.();
    }}
    width={picture.width}
    height={picture.height}
    loading="eager"
    fetchpriority={eager ? undefined : "low"}
    decoding="async"
  />
  {#if effect().effect === "shader"}
    <canvas aria-hidden="true" {@attach paint}></canvas>
  {/if}
{/snippet}

{#if toggle !== undefined && effect().effect === "shader"}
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
  <span class={["picture", { tinted: printable, decorative, quiet }]}>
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

  .quiet {
    background: var(--color-page);
  }

  .decorative {
    background: none;
  }

  .tinted.decorative img {
    opacity: 0;
  }

  .tinted img:has(+ :global([data-printed])) {
    filter: none;
    mix-blend-mode: normal;
    opacity: 0;
  }

  canvas {
    position: absolute;
    inset: 0 auto auto 0;
    image-rendering: pixelated;
    pointer-events: none;
    color: var(--color-picture);
    background-color: var(--color-page);
    visibility: hidden;
  }

  .quiet canvas {
    color: var(--color-background);
  }

  .picture :global([data-printed]) {
    visibility: visible;
  }
</style>
