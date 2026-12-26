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
    /** Attributes of a link or a button. A row without them only tells. */
    link?: HTMLAnchorAttributes | undefined;
    button?: HTMLButtonAttributes | undefined;
  }

  let {
    name,
    note,
    icon,
    lead,
    opens = false,
    danger = false,
    link,
    button,
  }: Props = $props();
  const uid = $props.id();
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
    <small id={uid}>{note}</small>
  </span>
  {#if opens}<span class="go"><Glyph name="chevron" /></span>{/if}
{/snippet}

{#if link !== undefined}
  <a class="row" aria-label={name} aria-describedby={uid} {...link}>
    {@render body()}
  </a>
{:else if button === undefined}
  <div class="row">{@render body()}</div>
{:else}
  <button
    class={["row", { danger }]}
    type="button"
    aria-label={name}
    aria-describedby={uid}
    {...button}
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
    color: var(--color-ink);
    text-align: start;
    text-decoration: none;
  }

  .danger {
    color: var(--color-problem);
  }

  [aria-disabled="true"] {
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
  }

  small {
    display: block;
    overflow: hidden;
    color: var(--color-soft);
    font-size: var(--font-note);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .go {
    --glyph-size: var(--small-glyph-size);

    display: grid;
    color: var(--color-soft);
    rotate: -90deg;
  }
</style>
