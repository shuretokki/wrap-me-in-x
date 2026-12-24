<script lang="ts">
  import type { Look } from "../lib/content/schema";
  import Choice from "./Choice.svelte";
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

{#snippet sample(id: string)}<Sample kind="pattern" {id} />{/snippet}

<Choice
  label="Shader"
  {name}
  options={ownEffectNames}
  value={value ?? "all"}
  onchange={(id) => onchange(id === "all" ? undefined : id)}
  preview={sample}
/>
