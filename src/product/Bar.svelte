<script lang="ts">
  import { resolve } from "$app/paths";
  import Start from "./Start.svelte";
</script>

<header>
  <a href={resolve("/")}>wrap me in x</a>
  <Start />
</header>

<style>
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    position: fixed;
    inset: 0 0 auto;
    z-index: 3;
    min-block-size: var(--space-bar);
    padding-inline: var(--space-edge);
  }

  header > a {
    display: inline-flex;
    align-items: center;
    min-block-size: var(--touch-size);
    font-weight: 500;
  }
</style>
