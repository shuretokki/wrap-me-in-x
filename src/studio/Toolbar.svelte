<script lang="ts">
  import type { Draft } from "./draft.svelte";
  import Glyph from "./Glyph.svelte";

  interface Props {
    draft: Draft;
    /** Fields that need a fix before visitors can see them. */
    broken: number;
    dark: boolean;
    trying: boolean;
    narrow: boolean;
    onpublish: () => void;
  }

  let {
    draft,
    broken,
    dark = $bindable(),
    trying = $bindable(),
    narrow = $bindable(),
    onpublish,
  }: Props = $props();
  const saving = {
    saved: "Saved",
    saving: "Saving…",
    failed: "Not saved",
  };
</script>

<header>
  <h1 class="visually-hidden">Studio</h1>
  <button
    type="button"
    aria-label="Undo"
    title="Undo"
    disabled={!draft.canUndo}
    onclick={draft.undo}><Glyph name="undo" /></button
  >
  <button
    type="button"
    aria-label="Redo"
    title="Redo"
    disabled={!draft.canRedo}
    onclick={draft.redo}><Glyph name="redo" /></button
  >
  <p class={{ problem: broken > 0 }} role="status">
    {broken > 0 ? `${broken} to fix` : saving[draft.saving]}
  </p>
  <button
    type="button"
    aria-label="Dark theme"
    title="Dark theme"
    aria-pressed={dark}
    onclick={() => {
      dark = !dark;
    }}><Glyph name="moon" /></button
  >
  <button
    class="wide"
    type="button"
    aria-label="Phone size"
    title="Phone size"
    aria-pressed={narrow}
    onclick={() => {
      narrow = !narrow;
    }}><Glyph name="phone" /></button
  >
  <button
    type="button"
    aria-label="Use as a visitor"
    title="Use as a visitor"
    aria-pressed={trying}
    onclick={() => {
      trying = !trying;
    }}><Glyph name="eye" /></button
  >
  <button class="publish notched" type="button" onclick={onpublish}>
    Publish
  </button>
</header>

<style>
  header {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    border-block-end: var(--line-width) solid var(--color-line);
    padding: var(--space-2) var(--space-3);
  }

  button {
    display: grid;
    place-items: center;
    min-inline-size: var(--touch-size);
    min-block-size: var(--touch-size);
  }

  button:disabled {
    opacity: 0.35;
    cursor: default;
  }

  [aria-pressed="true"] {
    box-shadow: var(--shadow-active);
  }

  p {
    flex: 1;
    color: var(--color-soft);
    font-size: var(--font-note);
    white-space: nowrap;
  }

  .problem {
    color: var(--color-problem);
  }

  .publish {
    margin-inline-start: var(--space-2);
    padding-inline: var(--space-4);
    background: var(--color-ink);
    color: var(--color-page);
    font: 600 var(--font-action)/1.4 var(--font-heading);
  }

  @media (width < 56.25em) {
    .wide {
      display: none;
    }
  }
</style>
