<script lang="ts">
  import { resolve } from "$app/paths";
  import KeyLink from "../../../templates/x/KeyLink.svelte";
  import Head from "../../Head.svelte";
</script>

<Head
  title="Page not found · wrap me in x"
  description="Nothing lives at this address."
/>

<main>
  <h1>Nothing<br />in here.</h1>
  <p>This address is empty. It may have moved.</p>
  <KeyLink href={resolve("/")} text="Go home" />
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
    font: 600 var(--font-closing) / 0.9 var(--font-heading);
  }

  p {
    font-size: var(--font-lead);
  }
</style>
