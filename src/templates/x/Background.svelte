<script lang="ts">
  import { setPictureEffect } from "../../lib/components/effect";
  import InkPicture from "../../lib/components/InkPicture.svelte";
  import type { Site } from "../../lib/content/schema";

  let { background }: { background: Site["background"] } = $props();
  setPictureEffect(() => background);

  function attachShader(el: HTMLCanvasElement) {
    let active = true;
    let detach: (() => void) | void;
    void import("../../lib/ink/background").then((mod) => {
      if (active) {
        detach = mod.shaderBackground(() => background)(el);
      }
    });
    return () => {
      active = false;
      detach?.();
    };
  }
</script>

{#if background.image !== undefined}
  <div class="background shown" aria-hidden="true">
    <InkPicture picture={{ ...background.image, alt: "" }} quiet />
  </div>
{:else if background.effect === "shader"}
  <canvas class="background" aria-hidden="true" {@attach attachShader}
  ></canvas>
{/if}

<style>
  .background {
    position: fixed;
    inset: 0;
    display: block;
    inline-size: 100%;
    block-size: 100%;
    color: var(--color-background);
    background-color: var(--color-page);
    object-fit: cover;
    image-rendering: pixelated;
    pointer-events: none;
    opacity: 0;
    transition: opacity var(--motion-reveal) ease-in-out;
  }

  .shown,
  .background:global([data-drawn]) {
    opacity: 1;
  }

  @media (width < 40em) {
    .background {
      display: none;
    }
  }
</style>
