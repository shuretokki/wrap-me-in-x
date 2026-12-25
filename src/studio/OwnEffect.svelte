<script lang="ts">
  import type { Look } from "#lib/content/schema.ts";
  import Choice from "./Choice.svelte";
  import Glyph from "./Glyph.svelte";
  import { ownEffectNames } from "./presets";
  import Sample from "./Sample.svelte";

  interface Props {
    /** Groups these options, unique on this page. */
    name: string;
    value: Look["banner"];
    onchange: (effect: Look["banner"]) => void;
  }

  let { name, value, onchange }: Props = $props();
</script>

{#snippet sample(id: string)}
  {#if id === "all"}
    <Glyph name="link" />
  {:else if id === "original"}
    <Glyph name="image" />
  {:else}
    <Sample kind="pattern" {id} />
  {/if}
{/snippet}

<Choice
  label="Shader"
  {name}
  options={ownEffectNames}
  value={value ?? "all"}
  onchange={(id) => onchange(id === "all" ? undefined : id)}
  preview={sample}
/>
