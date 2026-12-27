<script lang="ts" generics="T extends string">
  import type { Snippet } from "svelte";

  interface Props {
    label: string;
    /** Groups these options, unique on this page. */
    name: string;
    /** Value and text of each option. */
    options: ReadonlyArray<readonly [T, string, boolean?]>;
    /** Chosen option, or nothing when none fits. */
    value: T | undefined;
    onchange: (val: T) => void;
    /** Draws a small picture of an option, and turns all into tiles. */
    preview?: Snippet<[T]>;
  }

  let { label, name, options, value, onchange, preview }: Props =
    $props();
</script>

<div role="group" aria-label={label}>
  <h3>{label}</h3>
  <div class={preview === undefined ? "segments" : "tiles"}>
    {#each options as [id, text, disabled] (id)}
      <label>
        <input
          class="visually-hidden"
          type="radio"
          {name}
          data-field={name}
          checked={value === id}
          {disabled}
          onchange={() => onchange(id)}
        />
        {#if preview !== undefined}
          <span class="picture">{@render preview(id)}</span>
        {/if}
        <span class="text">{text}</span>
      </label>
    {/each}
  </div>
</div>

<style>
  h3 {
    margin: 0 0 var(--space-2);
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  label {
    position: relative;
    display: grid;
    color: var(--color-soft);
    cursor: pointer;
  }

  label:has(:disabled) {
    opacity: 0.35;
    cursor: default;
  }

  .segments {
    display: flex;
    flex-wrap: wrap;
    padding: var(--space-1);
    border-radius: var(--corner-large);
    background: var(--color-raised);
  }

  .segments label {
    flex: 1 0 auto;
    place-items: center;
    min-block-size: var(--touch-size);
    border-radius: var(--corner);
    padding-inline: var(--space-3);
  }

  .tiles {
    display: grid;
    grid-template-columns: repeat(
      auto-fill,
      minmax(var(--tile-width), 1fr)
    );
    gap: var(--space-3) var(--space-2);
  }

  .tiles label {
    align-content: start;
    gap: var(--space-1);
    min-block-size: var(--touch-size);
    font-size: var(--font-note);
    text-align: center;
  }

  .picture {
    display: grid;
    overflow: hidden;
    place-items: center;
    block-size: var(--tile-height);
    border-radius: var(--corner-large);
    background: var(--color-raised);
  }

  .segments label:has(:checked) {
    background: var(--color-ink);
    color: var(--color-page);
  }

  .tiles label:has(:checked) {
    color: var(--color-ink);
  }

  .tiles :checked + .picture {
    background: var(--color-ink);
    color: var(--color-page);
  }

  .text {
    margin-inline: calc(-1 * var(--space-1));
    overflow-wrap: anywhere;
  }

  .segments label:has(:focus-visible) {
    outline: var(--focus-width) solid var(--color-accent);
    outline-offset: calc(-1 * var(--focus-width));
  }

  .tiles label:has(:focus-visible) .text {
    text-decoration: underline var(--focus-width) var(--color-accent);
    text-underline-offset: var(--space-1);
  }

  @media (hover: hover) and (pointer: fine) {
    label:not(:has(:checked, :disabled)):hover {
      color: var(--color-ink);
    }
  }
</style>
