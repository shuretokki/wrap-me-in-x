<script lang="ts">
  import { tick } from "svelte";
  import type { Snippet } from "svelte";
  import { dndzone, TRIGGERS } from "svelte-dnd-action";
  import type { DndEvent } from "svelte-dnd-action";
  import { flip } from "svelte/animate";
  import { fromAction } from "svelte/attachments";
  import { prefersReducedMotion } from "svelte/motion";
  import type { Chip } from "./chip";
  import Dialog from "./Dialog.svelte";
  import Glyph from "./Glyph.svelte";

  interface Props {
    /** What this row holds, for screen readers. */
    name: string;
    chips: Array<Chip>;
    idx: number;
    onpick: (idx: number) => void;
    onadd?: () => void;
    add?: Snippet;
    /** Receives old positions in their new order. */
    onorder: (order: Array<number>) => void;
    onremove: () => void;
    /** Asks before removing, for things that take work to redo. */
    careful?: boolean;
  }

  const MOVE_MS = 160;
  const HOLD_MS = 180;
  let {
    name,
    chips,
    idx,
    onpick,
    onadd,
    add,
    onorder,
    onremove,
    careful = false,
  }: Props = $props();
  let question = $state<ReturnType<typeof Dialog>>();
  let list: HTMLElement;
  let row: HTMLElement;
  /** Order while somebody drags, before it counts. */
  let dragged = $state.raw<Array<Chip>>();
  const shown = $derived(dragged ?? chips);
  const picked = $derived(chips[idx]?.id);
  const flipDurationMs = $derived(
    prefersReducedMotion.current ? 0 : MOVE_MS,
  );

  function drop({ detail }: CustomEvent<DndEvent<Chip>>) {
    dragged = undefined;
    const order = detail.items.map(({ id }) =>
      chips.findIndex((el) => el.id === id),
    );
    // undo or an upload can change this row during a drag.
    const whole = order.length === chips.length && !order.includes(-1);
    if (whole && order.some((from, i) => from !== i)) {
      onorder(order);
    }
  }

  async function drag({ detail }: CustomEvent<DndEvent<Chip>>) {
    const { trigger, id: moved } = detail.info;
    if (trigger !== TRIGGERS.DRAG_STOPPED) {
      dragged = detail.items;
      return;
    }
    // a keyboard drag ends here, and gives up focus.
    dragged = undefined;
    await tick();
    const at = chips.findIndex(({ id }) => id === moved);
    list.querySelectorAll<HTMLElement>(":scope > li")[at]?.focus();
  }

  async function remove() {
    onremove();
    await tick();
    const chosen = list.querySelector<HTMLElement>(
      '[aria-pressed="true"]',
    );
    (chosen ?? row.querySelector("button"))?.focus();
  }
</script>

<div class="chips">
  <div class="row" bind:this={row}>
    {#if add !== undefined}
      {@render add()}
    {:else}
      <button
        class="chip"
        type="button"
        aria-label="Add"
        onclick={onadd}
      >
        <span class="add"><Glyph name="plus" /></span>
        <span class="caption">Add</span>
      </button>
    {/if}
    <ul
      bind:this={list}
      aria-label={name}
      {@attach fromAction(dndzone, () => ({
        items: shown,
        flipDurationMs,
        type: name,
        dropTargetStyle: {},
        delayTouchStart: HOLD_MS,
      }))}
      onclickcapture={(e) => {
        // svelte-dnd-action adds its own click to each tap.
        if (!e.isTrusted) {
          e.stopPropagation();
        }
      }}
      onconsider={drag}
      onfinalize={drop}
    >
      {#each shown as { id, src, label, broken } (id)}
        <li
          aria-label={label}
          animate:flip={{ duration: flipDurationMs }}
        >
          <button
            type="button"
            aria-pressed={id === picked}
            class={["chip", { broken }]}
            onclick={() =>
              onpick(chips.findIndex((el) => el.id === id))}
          >
            <!-- svelte-dnd-action skips presses on buttons. -->
            <span class="face">
              {#if src === undefined}
                <span class="blank"><Glyph name="image" /></span>
              {:else}
                <img {src} alt="" draggable="false" />
              {/if}
              <span class="label">{label}</span>
              {#if broken}
                <span class="visually-hidden">needs a fix</span>
              {/if}
            </span>
          </button>
          {#if id === picked}
            <button
              class="remove"
              type="button"
              aria-label={`Remove ${label}`}
              title="Remove"
              onclick={() =>
                careful ? question?.show() : void remove()}
              ><span class="face"><Glyph name="trash" /></span></button
            >
          {/if}
        </li>
      {/each}
    </ul>
  </div>
  {#if chips.length > 1}
    <p>Drag to change their order.</p>
  {/if}
</div>

{#if careful}
  <Dialog
    bind:this={question}
    title={`Remove ${chips[idx]?.label ?? "this"}?`}
    picture={chips[idx]?.src}
    action="Remove"
    stay="Keep"
    onaction={() => void remove()}
  >
    Undo brings it back while this studio is open.
  </Dialog>
{/if}

<style>
  .chips {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    min-inline-size: 0;
  }

  .row,
  ul {
    display: flex;
    gap: var(--space-2);
  }

  .row {
    overflow-inline: auto;
    min-inline-size: 0;
    padding: var(--space-1) var(--space-1) var(--space-2);
    overscroll-behavior-inline: contain;
    scrollbar-width: thin;
  }

  li {
    position: relative;
    flex: none;
    cursor: grab;
  }

  li:active {
    cursor: grabbing;
  }

  .chip {
    flex: none;
    inline-size: var(--chip-width);
    color: var(--color-soft);
    cursor: inherit;
    font-size: var(--font-note);
    text-align: start;
  }

  .chip .face,
  .row > .chip {
    display: grid;
    align-content: start;
    gap: var(--space-1);
    padding-block-end: var(--space-1);
  }

  /* a small icon sits in a corner of a larger place to press. */
  .remove .face {
    display: grid;
    place-items: start end;
    inline-size: 100%;
    block-size: 100%;
    padding: var(--space-1);
  }

  .label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .chip[aria-pressed="true"] {
    box-shadow: var(--shadow-active);
    color: var(--color-ink);
  }

  .chip.broken {
    color: var(--color-problem);
  }

  .remove {
    --glyph-size: var(--small-glyph-size);

    position: absolute;
    inset: 0 0 auto auto;
    inline-size: var(--touch-size);
    block-size: var(--touch-size);
    color: var(--color-remove);
    filter: var(--shadow-icon);
  }

  img,
  .add,
  .blank {
    display: grid;
    place-items: center;
    inline-size: 100%;
    block-size: var(--space-name-bar);
    border-radius: var(--corner-large);
    object-fit: cover;
  }

  .add {
    border: var(--line-width) dashed var(--color-soft);
  }

  .blank {
    background: var(--color-raised);
  }

  p {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  @media (width < 22.5em) {
    .row > .chip,
    .row > :global(.add) > :global(button) {
      inline-size: var(--touch-size);
      padding-inline: 0;
    }

    .row > .chip .caption,
    .row > :global(.add) :global(.caption) {
      display: none;
    }
  }
</style>
