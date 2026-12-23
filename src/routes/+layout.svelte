<script lang="ts">
  import { THEME_BOOTSTRAP } from "../boundary/preferences";
  import "./app.css";
  import "virtual:look.css";

  let { children } = $props();
</script>

<svelte:head>
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="icon" href="/favicon.ico" sizes="32x32" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <svelte:element this={"script"}
    >{THEME_BOOTSTRAP}</svelte:element
  >
</svelte:head>

{@render children()}
