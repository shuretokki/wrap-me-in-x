<script lang="ts">
  import { resolve } from "$app/paths";
  import Head from "../../Head.svelte";
</script>

<Head
  title="Page not found · wrap me in x"
  description="Nothing lives at this address."
/>

<main>
  <h1>Nothing<br />in here.</h1>
  <p>This address is empty. It may have moved.</p>
  <a href={resolve("/")}>Go home</a>
</main>

<style>
  main {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: flex-end;
    gap: var(--space-5);
    min-block-size: 100dvh;
    padding: var(--space-bar) var(--space-edge) var(--space-7);
  }

  h1 {
    font-weight: 400;
    font-size: var(--font-closing);
    line-height: 0.92;
    letter-spacing: var(--track-title);
  }

  p {
    font-size: var(--font-lead);
    letter-spacing: var(--track-text);
  }

  a {
    display: inline-flex;
    align-items: center;
    min-block-size: var(--touch-size);
    text-decoration: underline;
    text-underline-offset: var(--space-1);
  }
</style>
