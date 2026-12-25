<script lang="ts">
  import { resolve } from "$app/paths";
  import Head from "#product/Head.svelte";
  import Pill from "#product/Pill.svelte";
</script>

<Head
  title="Page not found · wrap me in x"
  description="Nothing lives at this address."
/>

<main>
  <h1>Nothing<br />in here.</h1>
  <p>This address is empty. It may have moved.</p>
  <Pill href={resolve("/")} text="Go home" large />
</main>

<style>
  main {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: flex-end;
    gap: var(--space-5);
    min-block-size: 100dvh;
    padding: var(--space-bar) var(--space-edge);
  }

  h1 {
    font: 700 var(--font-closing) / 0.95 var(--font-heading);
    letter-spacing: var(--tracking-large);
  }

  p {
    font-size: var(--font-lead);
  }
</style>
