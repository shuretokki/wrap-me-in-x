<script lang="ts">
  import "@fontsource-variable/inter";
  import { onMount } from "svelte";
  import type { Snippet } from "svelte";
  import { THEME_BOOTSTRAP } from "#boundary/preferences.ts";
  import { watchMovementPreference } from "#lib/motion.ts";
  import Bar from "./Bar.svelte";
  import "./product.css";

  let { children }: { children: Snippet } = $props();

  onMount(() => watchMovementPreference(false));
</script>

<svelte:head>
  <svelte:element this={"script"}>{THEME_BOOTSTRAP}</svelte:element>
</svelte:head>

<Bar />
{@render children()}
