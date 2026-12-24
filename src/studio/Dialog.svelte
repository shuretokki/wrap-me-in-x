<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    title: string;
    children: Snippet;
    /** Text of a button that changes something. */
    action: string;
    /** Text of a button that only closes this dialog. */
    stay: string;
    onaction: () => void;
  }

  let { title, children, action, stay, onaction }: Props = $props();
  const uid = $props.id();
  let dialog: HTMLDialogElement;
  let quiet: HTMLButtonElement;

  /** Open this dialog above our studio. */
  export function show() {
    dialog.showModal();
    // a second press of Enter must not remove anything.
    quiet.focus();
  }
</script>

<dialog bind:this={dialog} aria-labelledby={uid}>
  <h2 id={uid}>{title}</h2>
  <p>{@render children()}</p>
  <div>
    <button
      type="button"
      onclick={() => {
        dialog.close();
        onaction();
      }}>{action}</button
    >
    <button
      bind:this={quiet}
      class="main notched"
      type="button"
      onclick={() => dialog.close()}>{stay}</button
    >
  </div>
</dialog>

<style>
  dialog {
    max-inline-size: var(--dialog-width);
    border: var(--line-width) solid var(--color-ink);
    padding: var(--space-6);
    background: var(--color-page);
    color: inherit;
  }

  dialog::backdrop {
    background: var(--color-veil);
  }

  h2 {
    overflow-wrap: anywhere;
    font: 600 var(--font-name-bar)/1.2 var(--font-heading);
  }

  p {
    padding-block: var(--space-3) var(--space-5);
  }

  div {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-3);
  }

  button {
    min-block-size: var(--touch-size);
    padding-inline: var(--space-4);
  }

  .main {
    background: var(--color-ink);
    color: var(--color-page);
    font-weight: 600;
  }
</style>
