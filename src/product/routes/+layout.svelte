<script lang="ts">
  import "@fontsource-variable/atkinson-hyperlegible-next";
  import "@fontsource-variable/pixelify-sans";
  import { onMount } from "svelte";
  import icon from "#lib/components/mark.svg";
  import "#routes/app.css";
  import "#product/product.css";
  import { watchMovementPreference } from "#lib/motion.ts";
  import Bar from "#product/Bar.svelte";

  let { children } = $props();

  onMount(() => watchMovementPreference(false));
</script>

<svelte:head>
  <link rel="icon" href={icon} type="image/svg+xml" />
</svelte:head>

<Bar />
{@render children()}
