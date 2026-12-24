<script lang="ts">
  import { asset } from "$app/paths";
  import "@fontsource-variable/host-grotesk";
  import "../product.css";
  import Bar from "../Bar.svelte";

  let { children } = $props();
</script>

<svelte:head>
  <link rel="icon" href={asset("favicon.svg")} type="image/svg+xml" />
</svelte:head>

<Bar />
{@render children()}
