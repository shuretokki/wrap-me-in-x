<script lang="ts">
  import Glyph from "./Glyph.svelte";
  import { tabs } from "./groups";
  import type { Tab } from "./groups";

  let {
    active,
    onchoose,
  }: {
    active: Tab | undefined;
    onchoose: (tab: Tab) => void;
  } = $props();
</script>

<nav class="tabs" aria-label="Settings">
  {#each tabs as { id, icon } (id)}
    <button
      class="studio-feedback"
      type="button"
      data-settings-tab={id}
      aria-pressed={active === id}
      onclick={() => onchoose(id)}
    >
      <Glyph name={icon} />
      {id}
    </button>
  {/each}
</nav>

<style>
  .tabs {
    position: absolute;
    z-index: 2;
    inset-block-end: var(--space-3);
    inset-inline: var(--space-3);
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    inline-size: min(
      var(--frame-tabs-narrow-width),
      100% - var(--space-6)
    );
    min-block-size: var(--space-tab-bar-height);
    margin-inline: auto;
    border: var(--line-width) solid var(--color-line);
    border-radius: var(--corner-control);
    padding-inline: var(--space-3);
    background: var(--color-page);
    translate: 0 calc(-1 * env(safe-area-inset-bottom));
  }

  button {
    position: relative;
    display: grid;
    align-content: center;
    justify-items: center;
    min-block-size: var(--touch-size);
    border-radius: var(--corner-control);
    background: var(--interaction-color, transparent);
    color: var(--color-soft);
    font-size: var(--text-label);
    font-weight: var(--weight-label);
  }

  [aria-pressed="true"] {
    color: var(--color-ink);
  }

  [aria-pressed="true"]::after {
    position: absolute;
    inset-block-end: 0;
    inline-size: var(--frame-tab-indicator-width);
    block-size: var(--space-1);
    border-start-start-radius: var(--space-1);
    border-start-end-radius: var(--space-1);
    background: var(--color-accent);
    content: "";
  }

  @media (width >= 56.25em) {
    .tabs {
      inset-block-end: var(--space-5);
      inline-size: var(--frame-tabs-wide-width);
      translate: none;
    }
  }
</style>
