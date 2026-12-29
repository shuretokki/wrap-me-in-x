<script lang="ts">
  import { resolve } from "$app/paths";
  import { onMount } from "svelte";
  import type { Snippet } from "svelte";
  import {
    setAvatarEffect,
    setPictureEffect,
  } from "#lib/components/effect.ts";
  import type { Site } from "#lib/content/schema.ts";
  import { setIconSet } from "#lib/icons/style.ts";
  import { watchMovementPreference } from "#lib/motion.ts";
  import Background from "./Background.svelte";
  import MiniAvatar from "./MiniAvatar.svelte";
  import Settings from "./Settings.svelte";

  let { site, children }: { site: Site; children: Snippet } = $props();

  onMount(() => watchMovementPreference(site.startsPaused));
  setPictureEffect(() => site.pictures);
  setIconSet(() => site.icons);
  setAvatarEffect(() => site.avatar);
</script>

<Background background={site.background} />
<div class="column">
  <header>
    <a href={resolve("/")}>
      <MiniAvatar src={site.profile.avatar.src} />
      {site.profile.name}
    </a>
    <Settings privacy={site.privacy} />
  </header>
  <main id="content" tabindex="-1">{@render children()}</main>
</div>

<style>
  .column {
    position: relative;
    inline-size: min(100%, var(--space-profile-width));
    min-block-size: 100svh;
    margin-inline: auto;
    border-inline: var(--line-width) solid var(--color-line);
    background: var(--color-page);
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-block-end: var(--line-width) solid var(--color-line);
    padding: var(--space-2) var(--space-4);
  }

  header a {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-block-size: var(--touch-size);
    color: inherit;
    font: 600 var(--font-name-bar)/1.2 var(--font-heading);
    text-decoration: none;
  }

  main {
    display: grid;
    gap: var(--space-4);
    padding: var(--space-10) var(--space-4);
  }

  main > :global(:is(h1, h2)) {
    font-family: var(--font-heading);
    line-height: 1.2;
  }

  main > :global(h1) {
    font-size: var(--font-profile);
  }

  main > :global(h2) {
    margin-block-start: var(--space-4);
    font-size: var(--font-name-bar);
  }

  main > :global(:is(p, ul)) {
    max-inline-size: var(--view-text-width);
    text-wrap: pretty;
  }

  main :global(:is(p, li) a) {
    color: var(--color-accent);
    overflow-wrap: anywhere;
  }

  @media (width < 40em) {
    .column {
      border-inline: 0;
    }
  }
</style>
