<script lang="ts">
  import type { Picture, PictureChoice } from "#lib/content/schema.ts";
  import { inkPicture } from "#lib/ink/ink.ts";
  import { PATTERNS } from "#lib/ink/patterns.ts";
  import { getPictureEffect } from "./effect";

  interface Props {
    picture: Picture;
    eager?: boolean;
    toggle?: string;
    decorative?: boolean;
    /** Replaces what a site shows before a tap. */
    shows?: PictureChoice["shows"] | undefined;
    /** Replaces how a site draws its pictures. */
    effect?: PictureChoice;
    onready?: () => void;
  }

  let {
    picture,
    eager = false,
    toggle,
    decorative = false,
    shows,
    effect: own,
    onready,
  }: Props = $props();
  const shared = getPictureEffect();
  const effect = () => own ?? shared();
  let supported = $state(true);
  const original = $derived((shows ?? effect().shows) === "original");
  const tappable = $derived(toggle !== undefined && effect().tap);
  const drawn = $derived(
    effect().effect === "shader" && (tappable || !original),
  );
  const printable = $derived(supported && drawn);
  const paint = $derived(
    inkPicture({
      colorToggle: tappable,
      startsFull: original,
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
  // a tap flips this until an owner picks another start.
  let colour = $derived(tappable && original);

  // an "onload" attribute adds an inline script to built pages, which
  // our security policy blocks.
  function watchLoad(el: HTMLImageElement) {
    if (printable) {
      return undefined;
    }
    const events = new AbortController();
    const done = () => onready?.();
    el.addEventListener("load", done, { signal: events.signal });
    if (el.complete) {
      done();
    }
    return () => events.abort();
  }
</script>

{#snippet layers()}
  <img
    src={picture.src}
    alt={picture.alt ?? ""}
    {@attach watchLoad}
    width={picture.width}
    height={picture.height}
    loading="eager"
    fetchpriority={eager ? undefined : "low"}
    decoding="async"
  />
  {#if drawn}
    <canvas aria-hidden="true" {@attach paint}></canvas>
  {/if}
{/snippet}

{#if tappable && drawn}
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

  .picture :global([data-printed]) {
    visibility: visible;
  }
</style>
