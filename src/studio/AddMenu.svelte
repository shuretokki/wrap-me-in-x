<script lang="ts" generics="T extends string">
  import type { ComponentProps } from "svelte";
  import Glyph from "./Glyph.svelte";

  interface Props {
    /** What this menu adds, for screen readers. */
    label: string;
    options: ReadonlyArray<{
      id: T;
      text: string;
      glyph: ComponentProps<typeof Glyph>["name"];
    }>;
    onadd: (id: T) => void;
  }

  let { label, options, onadd }: Props = $props();
  const uid = $props.id();
  let menu: HTMLElement;
</script>

<div class="add">
  <button
    class="open notched"
    type="button"
    aria-label={label}
    popovertarget={uid}
  >
    <Glyph name="plus" /> Add <Glyph name="chevron" />
  </button>
  <div bind:this={menu} id={uid} class="menu" popover="auto">
    {#each options as { id, text, glyph } (id)}
      <button
        type="button"
        onclick={() => {
          menu.hidePopover();
          onadd(id);
        }}
      >
        <Glyph name={glyph} />
        {text}
      </button>
    {/each}
  </div>
</div>

<style>
  .add {
    justify-self: start;
  }

  button {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-block-size: var(--touch-size);
    padding-inline: var(--space-3);
    font-weight: 600;
  }

  .open {
    background: var(--color-raised);
  }

  .open:has(+ :popover-open) {
    background: var(--color-ink);
    color: var(--color-page);
  }

  .menu {
    inset: auto;
    position-area: block-end span-inline-end;
    position-try-fallbacks: flip-block;
    min-inline-size: var(--menu-width);
    margin: var(--space-1) 0;
    border: var(--line-width) solid var(--color-line);
    padding: 0;
    background: var(--color-raised);
    color: inherit;
  }

  .menu button {
    inline-size: 100%;
  }

  .menu button:focus-visible {
    background: var(--color-focus);
  }

  @media (hover: hover) and (pointer: fine) {
    .menu button:hover {
      background: var(--color-focus);
    }
  }
</style>
