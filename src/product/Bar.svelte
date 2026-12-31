<script lang="ts">
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { MediaQuery } from "svelte/reactivity";
  import {
    readPreference,
    writePreference,
  } from "#boundary/preferences.ts";
  import Wordmark from "#lib/components/Wordmark.svelte";
  import Icon from "#templates/x/Icon.svelte";
  import Start from "./Start.svelte";
  import { dark } from "./theme.ts";

  const system = new MediaQuery("prefers-color-scheme: dark");
  let choice = $state<string | null>(readPreference("theme"));

  $effect(() => {
    $dark = choice === "dark" || (choice !== "light" && system.current);
  });

  function toggleTheme() {
    const theme = $dark ? "light" : "dark";
    choice = theme;
    document.documentElement.dataset["theme"] = theme;
    writePreference("theme", theme);
  }
</script>

<header>
  <a href={resolve("/")}>
    <span class="visually-hidden">Wrap me in X</span>
    <Wordmark part="mark" />
  </a>
  {#if page.route.id === "/"}
    <button
      type="button"
      aria-label="Dark mode"
      aria-pressed={$dark}
      title={$dark ? "Light mode" : "Dark mode"}
      onclick={toggleTheme}
    >
      <span class="latch">
        <Icon name={$dark ? "sun" : "moon"} set="hugeicons" />
      </span>
    </button>
  {/if}
  <Start />
</header>

<style>
  header {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    position: fixed;
    inset: 0 0 auto;
    z-index: 3;
    min-block-size: var(--space-bar);
    padding-inline: var(--space-edge);
  }

  a {
    margin-inline-end: auto;
    display: grid;
    align-items: center;
    color: inherit;
    font-size: var(--font-name-bar);
    min-block-size: var(--touch-size);
  }

  button {
    inline-size: var(--touch-size);
    block-size: var(--touch-size);
    border-radius: var(--corner);
  }

  @media (hover: hover) and (pointer: fine) {
    button:hover {
      background: var(--color-ink);
      color: var(--color-page);
    }
  }
</style>
