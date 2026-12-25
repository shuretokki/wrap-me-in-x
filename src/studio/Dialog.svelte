<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    title: string;
    children: Snippet;
    /** Picture of what this dialog is about. */
    picture?: string | undefined;
    /** Text of a button that changes something. */
    action: string;
    /** Text of a button that only closes this dialog. */
    stay: string;
    onaction: () => void;
    /** Runs when somebody presses that second button. */
    onstay?: () => void;
  }

  let {
    title,
    children,
    picture,
    action,
    stay,
    onaction,
    onstay,
  }: Props = $props();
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

<dialog
  bind:this={dialog}
  aria-labelledby={uid}
  onclick={(e) => {
    if (e.target === dialog) {
      dialog.close();
    }
  }}
>
  <div class="card">
    {#if picture !== undefined}<img src={picture} alt="" />{/if}
    <div class="words">
      <h2 id={uid}>{title}</h2>
      <p>{@render children()}</p>
    </div>
    <div class="answers">
      <button
        bind:this={quiet}
        class="shaped"
        type="button"
        onclick={() => {
          dialog.close();
          onstay?.();
        }}>{stay}</button
      >
      <button
        class="action shaped"
        type="button"
        onclick={() => {
          dialog.close();
          onaction();
        }}>{action}</button
      >
    </div>
  </div>
</dialog>

<style>
  dialog {
    inline-size: min(100%, var(--dialog-width));
    border: 0;
    padding: var(--space-4);
    background: none;
    color: inherit;
  }

  dialog::backdrop {
    background: var(--color-veil);
  }

  .card {
    display: grid;
    gap: var(--space-5);
    border-radius: var(--corner-large);
    padding: var(--space-5);
    background: var(--color-raised);
  }

  img {
    display: block;
    inline-size: 100%;
    block-size: var(--picker-height);
    border-radius: var(--corner-large);
    object-fit: cover;
  }

  .words {
    display: grid;
    gap: var(--space-2);
  }

  h2 {
    overflow-wrap: anywhere;
    font: 600 var(--font-group)/1.2 var(--font-heading);
  }

  p {
    color: var(--color-soft);
  }

  .answers {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }

  button {
    min-block-size: var(--touch-size);
    background: var(--color-line);
    font-weight: 600;
  }

  button:focus-visible {
    text-decoration: underline var(--line-width);
    text-underline-offset: var(--space-1);
  }

  .action {
    background: var(--color-problem);
    color: var(--color-page);
  }

  @media (width < 56.25em) {
    dialog {
      inline-size: 100%;
      max-inline-size: none;
      margin-block-end: 0;
      padding: var(--space-3);
    }
  }
</style>
