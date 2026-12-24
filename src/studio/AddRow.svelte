<script lang="ts">
  import Glyph from "./Glyph.svelte";

  let { text, onadd }: { text: string; onadd: () => void } = $props();
</script>

<button type="button" onclick={onadd}>
  <Glyph name="plus" />
  {text}
</button>

<style>
  button {
    display: flex;
    align-items: center;
    justify-self: start;
    gap: var(--space-2);
    min-block-size: var(--touch-size);
    color: var(--color-soft);
    font-weight: 600;
  }

  @media (hover: hover) and (pointer: fine) {
    button:hover {
      color: var(--color-ink);
    }
  }
</style>
