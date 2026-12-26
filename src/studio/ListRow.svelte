<script lang="ts">
  import type { Snippet } from "svelte";
  import type {
    HTMLAnchorAttributes,
    HTMLButtonAttributes,
  } from "svelte/elements";
  import Glyph from "./Glyph.svelte";
  import type glyphs from "./glyphs.json";

  interface Props {
    name: string;
    note: string;
    icon?: keyof typeof glyphs | undefined;
    /** Picture or sample in place of an icon. */
    lead?: Snippet | undefined;
    /** Whether a press opens another view. */
    opens?: boolean;
    /** Whether this row removes something for good. */
    danger?: boolean;
    final?: boolean;
    /** Attributes for an interactive row. */
    link?: HTMLAnchorAttributes | undefined;
    button?:
      | (HTMLButtonAttributes & { "data-field"?: string })
      | undefined;
    end?: Snippet | undefined;
    noteId?: string;
  }

  const uid = $props.id();
  let {
    name,
    note,
    icon,
    lead,
    opens = false,
    danger = false,
    final = false,
    link,
    button,
    end,
    noteId = uid,
  }: Props = $props();
</script>

{#snippet body()}
  <span class="lead">
    {#if lead !== undefined}
      {@render lead()}
    {:else if icon !== undefined}
      <Glyph name={icon} />
    {/if}
  </span>
  <span class="words">
    <strong>{name}</strong>
    <small id={noteId}>{note}</small>
  </span>
  {#if opens}<span class="go"><Glyph name="chevron" /></span>{/if}
  {@render end?.()}
{/snippet}

{#if link !== undefined}
  <a
    {...link}
    class={["row studio-feedback", link.class]}
    aria-label={link["aria-label"] ?? name}
    aria-describedby={link["aria-describedby"] ?? noteId}
  >
    {@render body()}
  </a>
{:else if button === undefined}
  <span class="row">{@render body()}</span>
{:else}
  <button
    type="button"
    aria-label={name}
    aria-describedby={noteId}
    {...button}
    class={["row studio-feedback", button.class]}
    data-removal={final ? "confirm" : danger ? "warn" : undefined}
  >
    {@render body()}
  </button>
{/if}

<style>
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    inline-size: 100%;
    min-block-size: var(--frame-section-row-height);
    padding-block: var(--space-2);
    background: var(--interaction-color, transparent);
    color: var(--color-ink);
    text-align: start;
    text-decoration: none;
  }

  [data-removal="warn"] {
    color: var(--color-problem);
  }

  [data-removal="confirm"] {
    color: var(--color-page);
  }

  [data-removal="confirm"].row {
    background: color-mix(
      in srgb,
      var(--color-problem) 90%,
      var(--interaction-color, var(--color-problem))
    );
  }

  :is(:disabled, [aria-disabled="true"]) {
    opacity: 0.35;
  }

  .lead {
    display: grid;
    flex: none;
    place-items: center;
    overflow: clip;
    inline-size: var(--tile-height);
    block-size: var(--tile-height);
    border-radius: var(--space-4);
    background: var(--color-raised);
  }

  .lead > :global(img) {
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }

  .words {
    flex: 1;
    min-inline-size: 0;
  }

  strong {
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  small {
    display: block;
    color: var(--color-soft);
    font-size: var(--font-note);
    overflow-wrap: anywhere;
  }

  [data-removal="confirm"] .lead,
  [data-removal="confirm"] small {
    background: transparent;
    color: inherit;
  }

  .go {
    --glyph-size: var(--small-glyph-size);

    display: grid;
    color: var(--color-soft);
    rotate: -90deg;
  }
</style>
