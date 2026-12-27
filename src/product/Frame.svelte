<script lang="ts">
  import "@fontsource-variable/inter";
  import { onMount } from "svelte";
  import type { Snippet } from "svelte";
  import { watchMovementPreference } from "#lib/motion.ts";
  import Bar from "./Bar.svelte";
  import "./product.css";

  let { children }: { children: Snippet } = $props();

  onMount(() => watchMovementPreference(false));
</script>

<Bar />
{@render children()}
