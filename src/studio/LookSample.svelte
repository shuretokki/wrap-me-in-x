<script lang="ts">
  import type { Look } from "#lib/content/schema.ts";
  import type { Section } from "./groups";
  import IconSample from "./IconSample.svelte";
  import { defaultColours } from "./presets";
  import Sample from "./Sample.svelte";
  import { lookSamples } from "./section-values";

  let { id, look }: { id: Section["id"]; look: Look } = $props();
  const samples = $derived(lookSamples(look));
</script>

{#if id === "colours"}
  <Sample
    kind="palette"
    --swatch-page={look.light?.page ?? defaultColours.light.page}
    --swatch-ink={look.light?.accent ?? defaultColours.light.accent}
  />
{:else if id === "fonts"}
  <Sample kind="font" id={samples.fonts} />
{:else if id === "shape"}
  <Sample kind="shape" id={samples.shape} />
{:else if id === "icons"}
  <IconSample set={samples.icons} --icon-size="var(--space-3)" />
{:else if id === "background"}
  {#if samples.background.image === undefined}
    <Sample kind="scene" id={samples.background.shader} />
  {:else}
    <img alt="" src={samples.background.image} />
  {/if}
{:else if id === "effect"}
  <Sample kind="pattern" id={samples.effect} />
{:else if id === "layout"}
  <Sample kind="bar" id={samples.layout} />
{/if}

<style>
  img {
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }
</style>
