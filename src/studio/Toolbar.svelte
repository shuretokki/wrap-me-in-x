<script lang="ts">
  import Wordmark from "../lib/components/Wordmark.svelte";
  import type { Draft } from "./draft.svelte";
  import FixList from "./FixList.svelte";
  import Glyph from "./Glyph.svelte";
  import type { Spot } from "./spots";

  interface Props {
    draft: Draft;
    accountSaving?: Draft["saving"] | undefined;
    /** What visitors cannot see yet, by its place in a draft. */
    problems: Map<string, string>;
    onfix: (spot: Spot) => void;
    dark: boolean;
    trying: boolean;
    narrow: boolean;
    onpublish: () => void;
  }

  let {
    draft,
    accountSaving,
    problems,
    onfix,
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

  function keys(e: KeyboardEvent) {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "z") {
      return;
    }
    e.preventDefault();
    if (e.shiftKey) {
      draft.redo();
    } else {
      draft.undo();
    }
  }
</script>

<svelte:window onkeydown={keys} />

<header>
  <h1 class="visually-hidden">Studio</h1>
  <div class="mark"><Wordmark part="mark" /></div>
  <button
    type="button"
    aria-label="Undo"
    title="Undo"
    disabled={!draft.canUndo}
    onclick={draft.undo}><Glyph name="undo" /></button
  >
  <button
    class="redo"
    type="button"
    aria-label="Redo"
    title="Redo"
    disabled={!draft.canRedo}
    onclick={draft.redo}><Glyph name="redo" /></button
  >
  <div class="state" role="status">
    {#if problems.size > 0}
      <FixList {problems} {onfix} docs={draft.docs} />
    {:else}
      {saving[accountSaving ?? draft.saving]}
    {/if}
  </div>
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
  <button class="publish shaped" type="button" onclick={onpublish}>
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

  .mark {
    margin-inline: var(--space-2);
    font-size: var(--font-name-bar);
  }

  .state {
    flex: 1;
    color: var(--color-soft);
    font-size: var(--font-note);
    white-space: nowrap;
  }

  .publish {
    margin-inline-start: var(--space-2);
    padding-inline: var(--space-4);
    background: var(--color-ink);
    color: var(--color-page);
    font: 600 var(--font-action)/1.4 var(--font-heading);
  }

  @media (width < 22.5em) {
    .mark {
      display: none;
    }

    .state {
      min-inline-size: 0;
      white-space: normal;
    }

    .publish {
      padding-inline: var(--space-3);
    }
  }

  @media (width < 56.25em) {
    header {
      gap: 0;
      padding-inline: var(--space-1);
    }

    .wide,
    .redo:has(~ .state :global(button)) {
      display: none;
    }
  }
</style>
