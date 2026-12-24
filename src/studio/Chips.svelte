<script lang="ts">
  import Glyph from "./Glyph.svelte";

  interface Chip {
    key: string;
    src: string | undefined;
    label: string;
    broken?: boolean;
  }
  interface Props {
    /** What this row holds, for screen readers. */
    name: string;
    chips: Array<Chip>;
    idx: number;
    onpick: (idx: number) => void;
    onadd: () => void;
  }

  let { name, chips, idx, onpick, onadd }: Props = $props();
</script>

<ul aria-label={name}>
  <li>
    <button type="button" onclick={onadd}>
      <span class="add"><Glyph name="plus" /></span>Add
    </button>
  </li>
  {#each chips as { key, src, label, broken }, i (key)}
    <li>
      <button
        type="button"
        aria-pressed={i === idx}
        class={{ broken }}
        onclick={() => onpick(i)}
      >
        {#if src === undefined}
          <span class="blank"><Glyph name="image" /></span>
        {:else}
          <img {src} alt="" />
        {/if}
        {label}
        {#if broken}
          <span class="visually-hidden">needs a fix</span>
        {/if}
      </button>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: flex;
    gap: var(--space-2);
    overflow-inline: auto;
    min-inline-size: 0;
    padding-block-end: var(--space-2);
    overscroll-behavior-inline: contain;
    scrollbar-width: thin;
  }

  li {
    flex: none;
  }

  button {
    display: grid;
    gap: var(--space-1);
    overflow: hidden;
    inline-size: var(--chip-width);
    padding-block-end: var(--space-1);
    font-size: var(--font-note);
    text-align: start;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  [aria-pressed="true"] {
    box-shadow: var(--shadow-active);
  }

  .broken {
    color: var(--color-problem);
  }

  img,
  .add,
  .blank {
    display: grid;
    place-items: center;
    inline-size: 100%;
    block-size: var(--space-name-bar);
    object-fit: cover;
  }

  .add {
    border: var(--line-width) dashed var(--color-soft);
  }

  .blank {
    background: var(--color-raised);
  }
</style>
