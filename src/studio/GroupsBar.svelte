<script lang="ts">
  import Glyph from "./Glyph.svelte";

  interface Props {
    groups: ReadonlyArray<readonly [string, string]>;
    group: string;
    open: boolean;
    onchoose: (id: string) => void;
    onclose: () => void;
  }

  let { groups, group, open, onchoose, onclose }: Props = $props();
</script>

<div class={["groups", { open }]}>
  <div class="strip">
    {#each groups as [id, label] (id)}
      <button
        type="button"
        aria-pressed={group === id}
        onclick={() => onchoose(id)}>{label}</button
      >
    {/each}
  </div>
  <button
    class="done"
    type="button"
    aria-label="Close settings"
    onclick={onclose}><Glyph name="check" /></button
  >
</div>

<style>
  .groups {
    display: none;
  }

  @media (width < 56.25em) {
    .groups.open {
      display: flex;
      grid-area: groups;
      border-block: var(--line-width) solid var(--color-line);
    }

    .strip {
      display: flex;
      flex: 1;
      overflow: auto hidden;
      padding-inline: var(--space-2);
      overscroll-behavior: contain;
      scrollbar-width: none;
      touch-action: pan-x;
    }

    .strip button {
      flex: none;
      min-block-size: var(--touch-size);
      padding-inline: var(--space-3);
      color: var(--color-soft);
      white-space: nowrap;
    }

    .strip [aria-pressed="true"] {
      color: var(--color-accent);
    }

    .done {
      display: grid;
      flex: none;
      place-items: center;
      inline-size: var(--tab-height);
      border: var(--space-1) solid transparent;
      border-radius: var(--corner);
      background: var(--color-ink) padding-box;
      color: var(--color-page);
    }
  }
</style>
