<script lang="ts">
  import type { Snippet } from "svelte";
  import IconButton from "./IconButton.svelte";

  let {
    title,
    children,
    closeLabel = "Close",
    locked = false,
    onclose,
  }: {
    title: string;
    children: Snippet;
    closeLabel?: string | null;
    locked?: boolean;
    onclose?: () => void;
  } = $props();
  const uid = $props.id();
  let dialog: HTMLDialogElement;
  let trigger: Element | null;
  let outside = false;
  let active = false;

  function finish() {
    if (!active) {
      return;
    }
    active = false;
    if (
      trigger &&
      "focus" in trigger &&
      typeof trigger.focus === "function"
    ) {
      trigger.focus();
    }
    onclose?.();
  }

  /**
   * Open this sheet above Studio.
   *
   * @param from - Control that opened this sheet, if known.
   * @returns Nothing.
   */
  export function show(from?: HTMLElement) {
    if (!dialog.open) {
      trigger = from ?? document.activeElement;
      outside = false;
      active = true;
      dialog.showModal();
    }
  }

  /**
   * Close this sheet and return focus if no action is running.
   *
   * @returns Nothing.
   */
  export function close() {
    if (locked || !dialog.open) {
      return;
    }
    dialog.close();
    finish();
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby={uid}
  // a second press of Escape closes a dialog without asking us.
  onclose={finish}
  oncancel={(e) => {
    e.preventDefault();
    close();
  }}
  onpointerdown={(e) => {
    outside = e.target === dialog;
  }}
  onclick={(e) => {
    if (outside && e.target === dialog) {
      close();
    }
    outside = false;
  }}
>
  <header>
    <h2 id={uid}>{title}</h2>
    {#if closeLabel !== null}
      <IconButton
        label={closeLabel}
        icon="close"
        off={locked}
        onclick={close}
      />
    {/if}
  </header>
  <div class="sheet-content">{@render children()}</div>
</dialog>

<style>
  [open] {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    overflow: hidden;
    inline-size: min(
      100% - 2 * var(--space-3),
      var(--frame-card-narrow-max-width)
    );
    max-block-size: 90dvh;
    border: var(--line-width) solid var(--color-line);
    border-radius: var(--space-6);
    padding: 0;
    background: var(--color-page);
    color: var(--color-ink);
    white-space: normal;
  }

  dialog::backdrop {
    background: var(--color-veil);
  }

  header {
    display: flex;
    align-items: center;
    min-block-size: var(--space-name-bar);
    padding-inline: var(--space-4) var(--space-2);
  }

  h2 {
    flex: 1;
    font: 600 var(--text-heading) / 1.25 var(--font-heading);
    overflow-wrap: anywhere;
  }

  .sheet-content {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
    overflow: auto;
    padding: var(--space-2) var(--space-4) var(--space-5);
    overscroll-behavior: contain;
  }

  @media (width < 56.25em) {
    [open] {
      margin-block-end: var(--space-3);
    }
  }
</style>
