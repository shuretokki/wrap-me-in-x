<script lang="ts">
  import { THEME_BOOTSTRAP } from "#boundary/preferences.ts";
  import "./app.css";
  import "virtual:look.css";

  let { children } = $props();
</script>

<svelte:head>
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="icon" href="/favicon.ico" sizes="32x32" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <svelte:element this={"script"}>{THEME_BOOTSTRAP}</svelte:element>
</svelte:head>

<a class="skip" href="#content">Skip to content</a>
{@render children()}

<style>
  .skip {
    position: fixed;
    z-index: 6;
    inset: var(--space-2) auto auto var(--space-2);
    display: grid;
    place-items: center;
    min-block-size: var(--touch-size);
    padding-inline: var(--space-4);
    background: var(--color-ink);
    color: var(--color-page);
  }

  .skip:not(:focus) {
    clip-path: inset(50%);
    pointer-events: none;
  }
</style>
