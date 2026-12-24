<script lang="ts">
  import Glyph from "./Glyph.svelte";

  interface Props {
    idx: number;
    total: number;
    onmove: (by: number) => void;
    onremove: () => void;
  }

  let { idx, total, onmove, onremove }: Props = $props();
</script>

<div>
  <button type="button" disabled={idx === 0} onclick={() => onmove(-1)}>
    <Glyph name="up" /> Earlier
  </button>
  <button
    type="button"
    disabled={idx === total - 1}
    onclick={() => onmove(1)}
  >
    <Glyph name="down" /> Later
  </button>
  <button class="remove" type="button" onclick={onremove}>
    <Glyph name="trash" /> Remove
  </button>
</div>

<style>
  div {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  button {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-block-size: var(--touch-size);
    padding-inline-end: var(--space-3);
    font-weight: 600;
  }

  button:disabled {
    opacity: 0.35;
  }

  .remove {
    color: var(--color-problem);
  }
</style>
