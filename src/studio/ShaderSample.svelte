<script lang="ts">
  import { drawStill } from "../lib/ink/still";
  import type { Site } from "../lib/content/schema";
  import Sample from "./Sample.svelte";

  let { id }: { id: Site["background"]["shader"] | "none" } = $props();
</script>

{#if id === "none"}
  <Sample kind="pattern" {id} />
{:else}
  <canvas {@attach drawStill(id)} aria-hidden="true"></canvas>
{/if}

<style>
  canvas {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    background-color: var(--color-page);
    color: var(--color-ink);
    image-rendering: pixelated;
  }
</style>
