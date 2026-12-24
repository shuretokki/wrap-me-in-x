<script lang="ts">
  import { resolve } from "$app/paths";
  import Start from "./Start.svelte";
  import Wordmark from "../lib/components/Wordmark.svelte";
</script>

<header>
  <a href={resolve("/")}>
    <span class="visually-hidden">Wrap me in X</span>
    <Wordmark part="whole" />
  </a>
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

  a {
    display: grid;
    align-items: center;
    color: inherit;
    font-size: var(--font-name-bar);
    min-block-size: var(--touch-size);
  }
</style>
