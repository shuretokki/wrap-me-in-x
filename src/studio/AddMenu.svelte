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
  let menu = $state<HTMLDivElement | null>(null);

  function focusFirst(e: Event) {
    const trigger = "[data-dropdown-menu-trigger]:focus-visible";
    if (!document.activeElement?.matches(trigger)) {
      return;
    }
    const el = menu?.querySelector<HTMLElement>('[role="menuitem"]');
    el?.focus({ preventScroll: true });
    if (el === document.activeElement) {
      e.preventDefault();
    }
  }
</script>

<div class="add">
  <DropdownMenu.Root>
    <DropdownMenu.Trigger class="slim" aria-label={label} {disabled}>
      <Glyph name="plus" /> <span class="caption">Add</span>
    </DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        bind:ref={menu}
        data-list
        align="start"
        sideOffset={4}
        preventScroll={false}
        onOpenAutoFocus={focusFirst}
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

  .add > :global(button[data-state="open"]) {
    --fill: var(--color-ink);

    color: var(--color-page);
  }

  :global([data-dropdown-menu-content][data-list]) {
    min-inline-size: var(--menu-width);
  }
</style>
