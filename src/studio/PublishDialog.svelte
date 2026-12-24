<script lang="ts">
  let { onreset }: { onreset: () => void } = $props();
  let dialog: HTMLDialogElement;

  /** Open this dialog above our studio. */
  export function show() {
    dialog.showModal();
  }
</script>

<dialog bind:this={dialog} aria-labelledby="publish-title">
  <h2 id="publish-title">Publishing comes later</h2>
  <p>
    This is a first try of our studio. Your draft stays in this browser,
    and nobody else can see it.
  </p>
  <div>
    <button
      type="button"
      onclick={() => {
        onreset();
        dialog.close();
      }}>Start over</button
    >
    <button
      class="main notched"
      type="button"
      onclick={() => dialog.close()}>Keep editing</button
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
