<script lang="ts">
  import Wordmark from "#lib/components/Wordmark.svelte";
  import Button from "./Button.svelte";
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
    settingsOpen: boolean;
    onpublish: (from: HTMLElement) => void;
  }

  let {
    draft,
    accountSaving,
    problems,
    onfix,
    dark = $bindable(),
    trying = $bindable(),
    narrow = $bindable(),
    settingsOpen,
    onpublish,
  }: Props = $props();
  const saving = {
    saved: { text: "Saved", glyph: "check" },
    saving: { text: "Saving…", glyph: "loading" },
    failed: { text: "Not saved", glyph: "alert" },
  } as const;
  const state = $derived(accountSaving ?? draft.saving);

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
  <div class="set">
    <button
      class="studio-feedback"
      type="button"
      aria-label="Undo"
      title="Undo"
      disabled={!draft.canUndo}
      onclick={draft.undo}><Glyph name="undo" /></button
    >
    <button
      class="redo studio-feedback"
      type="button"
      aria-label="Redo"
      title="Redo"
      disabled={!draft.canRedo}
      onclick={draft.redo}><Glyph name="redo" /></button
    >
  </div>
  <div class="state" role="status">
    {#if problems.size > 0}
      <FixList {problems} {onfix} docs={draft.docs} />
    {:else}
      <span class={["sign", state]} title={saving[state].text}>
        <Glyph name={saving[state].glyph} />
      </span>
      <span class="word">{saving[state].text}</span>
    {/if}
  </div>
  <div class="set">
    <button
      class="studio-feedback"
      type="button"
      aria-label="Dark theme"
      title="Dark theme"
      aria-pressed={dark}
      onclick={() => {
        dark = !dark;
      }}><Glyph name="moon" /></button
    >
    <button
      class="wide studio-feedback"
      type="button"
      aria-label="Phone size"
      title="Phone size"
      aria-pressed={narrow}
      onclick={() => {
        narrow = !narrow;
      }}><Glyph name="phone" /></button
    >
    <button
      class="studio-feedback"
      type="button"
      aria-label="Use as a visitor"
      title="Use as a visitor"
      aria-pressed={trying}
      onclick={() => {
        trying = !trying;
      }}><Glyph name="eye" /></button
    >
  </div>
  <div class="publish">
    <Button
      slim
      kind={settingsOpen ? "normal" : "main"}
      onclick={(e) => onpublish(e.currentTarget)}
    >
      Publish
    </Button>
  </div>
</header>

<style>
  header {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    border-block-end: var(--line-width) solid var(--color-line);
    padding: var(--space-1) var(--space-3);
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

  .set {
    position: relative;
    isolation: isolate;
    display: flex;
  }

  .set::before {
    position: absolute;
    z-index: -1;
    inset: var(--space-1) 0;
    border-radius: var(--corner-control);
    background: var(--color-raised);
    content: "";
  }

  .set button {
    position: relative;
  }

  .set button::before {
    position: absolute;
    z-index: -1;
    inset: var(--space-1) 0;
    border-radius: var(--corner-control);
    background: var(--interaction-color, transparent);
    content: "";
  }

  .set [aria-pressed="true"] {
    color: var(--color-page);
  }

  .set [aria-pressed="true"]::before {
    background: color-mix(
      in srgb,
      var(--color-ink) 84%,
      var(--interaction-color, var(--color-ink))
    );
  }

  .mark {
    margin-inline: var(--space-2);
    font-size: var(--text-title);
  }

  .state {
    flex: 1;
    color: var(--color-soft);
    font-size: var(--font-note);
    white-space: nowrap;
  }

  .sign {
    display: none;
  }

  .failed {
    color: var(--color-problem);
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
      --button-padding: var(--space-3);
    }
  }

  @media (width < 56.25em) {
    header {
      padding-inline: var(--space-2);
    }

    /* words of different lengths would push every button here. */
    .sign {
      display: grid;
      place-items: center;
    }

    .word {
      position: absolute;
      overflow: clip;
      inline-size: var(--line-width);
      block-size: var(--line-width);
    }

    .wide,
    .set:has(~ .state :global(button)) .redo {
      display: none;
    }
  }
</style>
