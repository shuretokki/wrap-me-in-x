<script lang="ts">
  import { Combobox } from "bits-ui";

  interface Option {
    id: string;
    text: string;
    /** Shorter text for a chosen option. */
    short?: string;
    /** More words that find this option. */
    also?: string;
  }
  interface Props {
    label: string;
    value: string;
    options: ReadonlyArray<Option>;
    onchange: (val: string) => void;
  }

  let { label, value, options, onchange }: Props = $props();
  const uid = $props.id();
  let open = $state(false);
  let search = $state("");
  const chosen = $derived(options.find(({ id }) => id === value));
  const shown = $derived(chosen?.short ?? chosen?.text ?? "");
  const plain = (text: string) =>
    text.normalize("NFD").replaceAll(/\p{M}/gu, "").toLowerCase();
  const found = $derived.by(() => {
    const words = plain(search).trim();
    if (words === "") {
      return options;
    }
    const hits = options.filter(({ text, also = "" }) =>
      plain(`${text} ${also}`).includes(words),
    );
    // a name that starts with these letters is a likelier match.
    return hits.toSorted(
      (a, b) =>
        Number(plain(b.text).startsWith(words)) -
        Number(plain(a.text).startsWith(words)),
    );
  });
</script>

<div class="field">
  <label for={uid}>{label}</label>
  <Combobox.Root
    type="single"
    {value}
    bind:open
    allowDeselect={false}
    inputValue={shown}
    onValueChange={onchange}
    onOpenChange={() => {
      search = "";
    }}
  >
    <div class="box">
      <Combobox.Input
        id={uid}
        defaultValue={shown}
        autocomplete="off"
        spellcheck="false"
        onfocus={(e) => e.currentTarget.select()}
        onclick={() => {
          open = true;
        }}
        oninput={(e) => {
          search = e.currentTarget.value;
        }}
        onblur={(e) => {
          e.currentTarget.value = shown;
        }}
      />
    </div>
    <Combobox.Portal>
      <Combobox.Content data-list align="start" sideOffset={4}>
        <!-- a fresh list starts at its top, where a best match is. -->
        {#key search}
          <Combobox.Viewport class="rows">
            {#each found as { id, text, short } (id)}
              <Combobox.Item
                value={id}
                label={short ?? text}
                data-choice
              >
                {text}
              </Combobox.Item>
            {:else}
              <p data-choice>Nothing matches “{search}”.</p>
            {/each}
          </Combobox.Viewport>
        {/key}
      </Combobox.Content>
    </Combobox.Portal>
  </Combobox.Root>
</div>

<style>
  .field {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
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
    display: flex;
    align-items: center;
    border-block-end: var(--line-width) solid transparent;
    border-radius: var(--corner-large);
    background: var(--color-raised);
  }

  .box:focus-within {
    outline: var(--line-width) solid var(--color-ink);
    outline-offset: calc(-1 * var(--line-width));
    background: var(--color-focus);
  }

  .box :global(input) {
    flex: 1;
    min-inline-size: 0;
    min-block-size: var(--field-height);
    border: 0;
    padding-inline: var(--space-2) 0;
    background: none;
    color: inherit;
    font: inherit;
    text-overflow: ellipsis;
  }

  .box :global(input:focus-visible) {
    outline: 0;
  }

  :global([data-list] .rows) {
    overflow: auto;
    max-block-size: min(
      var(--menu-height),
      var(--bits-floating-available-height)
    );
    overscroll-behavior: contain;
  }

  :global([data-list]) {
    z-index: 5;
    border: var(--line-width) solid var(--color-line);
    border-radius: var(--corner-large);
    background: var(--color-raised);
    color: var(--color-ink);
  }

  :global([data-list] [data-choice]) {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-block-size: var(--touch-size);
    border-radius: var(--corner-large);
    padding-inline: var(--space-3);
    cursor: pointer;
  }

  :global([data-list] [data-highlighted]) {
    outline: 0;
    background: var(--color-ink);
    color: var(--color-page);
  }

  :global([data-combobox-content][data-list]) {
    min-inline-size: max(
      var(--bits-combobox-anchor-width),
      var(--menu-width)
    );
  }
</style>
