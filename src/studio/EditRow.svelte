<script lang="ts">
  import type { Snippet } from "svelte";
  import Glyph from "./Glyph.svelte";

  interface Props {
    /** What a remove button does, for screen readers. */
    remove: string;
    onremove: () => void;
    /** Whether one field takes this whole line. */
    single?: boolean;
    unlabelled?: boolean;
    /** Two fields that share one line. */
    children: Snippet;
  }

  let {
    remove,
    onremove,
    single = false,
    unlabelled = false,
    children,
  }: Props = $props();
</script>

<div class={["row", { unlabelled }]}>
  <div class={["fields", { single }]}>{@render children()}</div>
  <button
    class="studio-feedback"
    type="button"
    aria-label={remove}
    title="Remove"
    onclick={onremove}><Glyph name="trash" /></button
  >
</div>

<style>
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) var(--touch-size);
    gap: var(--space-1);
  }

  .fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
    gap: var(--space-2);
  }

  .single {
    grid-template-columns: minmax(0, 1fr);
  }

  button {
    --glyph-size: var(--small-glyph-size);

    display: grid;
    place-items: center;
    min-block-size: var(--touch-size);
    margin-block-start: var(--space-5);
    align-self: start;
    border-radius: var(--corner-control);
    background: var(--interaction-color, transparent);
    color: var(--color-remove);
  }

  .unlabelled {
    align-items: center;
  }

  .unlabelled button {
    align-self: center;
    margin-block-start: 0;
  }
</style>
