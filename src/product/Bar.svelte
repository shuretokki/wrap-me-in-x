<script lang="ts">
  import { resolve } from "$app/paths";
  import logo from "./logo.svg";
  import Start from "./Start.svelte";
</script>

<header>
  <a href={resolve("/")}>
    <img src={logo} alt="Wrap me in x" width="1240" height="440" />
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
    min-block-size: var(--touch-size);
  }

  img {
    inline-size: var(--logo-width);
    block-size: auto;
  }
</style>
