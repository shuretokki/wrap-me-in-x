<script lang="ts">
  import Glyph from "./Glyph.svelte";

  interface Props {
    label: string;
    value: string;
    /** Value and text of each option. */
    options: ReadonlyArray<readonly [string, string]>;
    onchange: (val: string) => void;
  }

  let { label, value, options, onchange }: Props = $props();
  const uid = $props.id();
</script>

<div class="field">
  <label for={uid}>{label}</label>
  <div class="box">
    <select
      id={uid}
      {value}
      onchange={(e) => onchange(e.currentTarget.value)}
    >
      {#each options as [id, text] (id)}
        <option value={id}>{text}</option>
      {/each}
    </select>
    <Glyph name="chevron" />
  </div>
</div>

<style>
  .field {
    display: grid;
    align-content: start;
    gap: var(--space-1);
    min-inline-size: 0;
  }

  label {
    color: var(--color-soft);
    font-size: var(--font-note);
    font-weight: 600;
  }

  .box {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    border-block-end: var(--line-width) solid var(--color-line);
    padding-inline-end: var(--space-2);
    background: var(--color-raised);
  }

  .box:focus-within {
    border-block-end-color: var(--color-ink);
    background: var(--color-focus);
  }

  /* our arrow sits below a menu that covers its whole box. */
  select {
    grid-area: 1 / 1 / 2 / 3;
    appearance: none;
    inline-size: 100%;
    min-block-size: var(--touch-size);
    border: 0;
    padding-inline: var(--space-3) var(--space-6);
    background: none;
    color: inherit;
    font: inherit;
    text-overflow: ellipsis;
  }

  select:focus-visible {
    outline: 0;
  }

  .box > :global(svg) {
    grid-area: 1 / 2;
    pointer-events: none;
  }

  option {
    background: var(--color-raised);
  }
</style>
