<script lang="ts">
  import "@fontsource-variable/atkinson-hyperlegible-next";
  import "@fontsource-variable/pixelify-sans";
  import { onMount } from "svelte";
  import { watchMovementPreference } from "../../lib/motion";
  import "../../routes/app.css";
  import "../product.css";
  import icon from "../../lib/components/mark.svg";
  import Bar from "../Bar.svelte";

  let { children } = $props();

  onMount(() => watchMovementPreference(false));
</script>

<svelte:head>
  <link rel="icon" href={icon} type="image/svg+xml" />
</svelte:head>

<Bar />
{@render children()}
