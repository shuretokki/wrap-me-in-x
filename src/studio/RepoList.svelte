<script lang="ts">
  import Field from "./Field.svelte";

  interface Item {
    id: string;
    name: string;
    /** Quiet lines below a name. */
    notes: Array<string>;
    /** Short text at a row's end, such as its place in an order. */
    end: string;
    checked: boolean;
    disabled: boolean;
  }

  interface Props {
    /** Names a search field, unique on this page. */
    name: string;
    items: Array<Item>;
    empty: string;
    onpick: (id: string, on: boolean) => void;
  }

  // a shorter list is quicker to read than to search.
  const MIN_SEARCHED = 8;

  let { name, items, empty, onpick }: Props = $props();
  let query = $state("");
  const searched = $derived(items.length > MIN_SEARCHED);
  const shown = $derived(
    items.filter(
      (el) =>
        !searched ||
        [el.name, ...el.notes]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    ),
  );
</script>

{#if searched}
  <Field
    label="Search"
    {name}
    value={query}
    onchange={(val) => {
      query = val;
    }}
  />
{/if}
<div class="list">
  {#each shown as { id, name: title, notes, end, ...state } (id)}
    <label>
      <input
        type="checkbox"
        {...state}
        onchange={(e) => onpick(id, e.currentTarget.checked)}
      />
      <span class="words">
        <b>{title}</b>
        {#each notes as note, i (i)}<span>{note}</span>{/each}
      </span>
      <span class="end">{end}</span>
    </label>
  {:else}
    <p>{items.length === 0 ? empty : "Nothing matches."}</p>
  {/each}
</div>

<style>
  .list {
    display: grid;
    overflow: hidden auto;
    max-block-size: var(--menu-height);
    overscroll-behavior: contain;
  }

  label {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-3);
    min-block-size: var(--touch-size);
    padding-block: var(--space-1);
    cursor: pointer;
  }

  label:has(:disabled) {
    color: var(--color-soft);
    cursor: default;
  }

  input {
    inline-size: var(--icon-size);
    block-size: var(--icon-size);
    margin: 0 0 0 var(--space-1);
    accent-color: var(--color-accent);
    color-scheme: dark;
  }

  .words {
    display: grid;
    overflow-wrap: anywhere;
  }

  .words span,
  .end,
  p {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  .end {
    padding-inline-end: var(--space-2);
  }

  /* a phone shows one group at a time, which scrolls already. */
  @media (width < 56.25em) {
    .list {
      max-block-size: none;
    }
  }
</style>
