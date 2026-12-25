<script lang="ts" generics="T extends string">
  import { DropdownMenu } from "bits-ui";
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
    onadd: (id: T) => Promise<void>;
    onclose?: (e: Event) => void;
    disabled?: boolean;
  }

  let { label, options, onadd, onclose, disabled }: Props = $props();
</script>

<div class="add">
  <DropdownMenu.Root>
    <DropdownMenu.Trigger class="shaped" aria-label={label} {disabled}>
      <Glyph name="plus" /> Add
    </DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        data-list
        align="start"
        sideOffset={4}
        preventScroll={false}
        onCloseAutoFocus={onclose ?? ((e) => e.preventDefault())}
        loop
      >
        {#each options as { id, text, glyph } (id)}
          <DropdownMenu.Item
            data-choice
            textValue={text}
            onSelect={() => void onadd(id)}
          >
            <Glyph name={glyph} />
            {text}
          </DropdownMenu.Item>
        {/each}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>
</div>

<style>
  .add {
    justify-self: start;
  }

  .add > :global(button) {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-block-size: var(--touch-size);
    padding-inline: var(--space-3);
    background: var(--color-raised);
    font-weight: 600;
  }

  .add > :global(button[data-state="open"]) {
    background: var(--color-ink);
    color: var(--color-page);
  }

  :global([data-dropdown-menu-content][data-list]) {
    min-inline-size: var(--menu-width);
  }
</style>
