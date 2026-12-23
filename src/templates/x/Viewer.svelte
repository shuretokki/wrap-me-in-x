<script lang="ts">
  import { flushSync } from "svelte";
  import type { Snippet } from "svelte";
  import { limitCanvases } from "../../lib/ink/frames";
  import { calm, playTogether } from "../../lib/motion";
  import { holdScroll } from "../../lib/scroll";
  import Icon from "./Icon.svelte";
  import {
    measureAtRest,
    planClosing,
    planOpening,
    visibleBox,
  } from "./travel";

  interface Props {
    idx: number | undefined;
    length: number;
    name: (idx: number) => string;
    thumbnail: (idx: number) => HTMLElement | undefined;
    title: (idx: number) => HTMLElement | undefined;
    ceiling: () => number;
    picture: Snippet<[number, () => void]>;
    details: Snippet<[number]>;
  }

  const FIRST_FRAME_LIMIT_MS = 250;
  const SCROLL_KEYS =
    /^(?:Arrow(?:Up|Down)|Page(?:Up|Down)|Home|End)$/;
  const FADE_LIMIT_MS = 300;
  let {
    idx = $bindable(),
    length,
    name,
    thumbnail,
    title,
    ceiling,
    picture,
    details,
  }: Props = $props();
  let dialog: HTMLDialogElement;
  let outer: HTMLDivElement;
  let middle: HTMLDivElement;
  let inner: HTMLDivElement;
  let heading: HTMLDivElement;
  let about: HTMLDivElement;
  let closeButton: HTMLButtonElement;
  let phase = $state<"waiting" | "open" | "closing">("waiting");
  let opened: number | undefined;
  let ready = () => {};
  let travel: ReturnType<typeof playTogether> | undefined;

  const shownPart = (el: HTMLElement) =>
    visibleBox(el, ceiling(), dialog.clientHeight);

  function plan(project: number, source: HTMLElement) {
    return planOpening(
      { outer, middle, inner, heading, about },
      {
        screen: {
          width: dialog.clientWidth,
          height: dialog.clientHeight,
        },
        box: shownPart(source),
        title: title(project),
      },
    );
  }

  /**
   * Open one project from its thumbnail.
   *
   * This viewer stays invisible until its picture has drawn a first frame.
   *
   * @param project - Position of this project in our timeline.
   */
  export async function open(project: number) {
    const source = thumbnail(project);
    if (dialog.open || source === undefined) {
      return;
    }
    opened = project;
    const { promise: drawn, resolve } =
      Promise.withResolvers<void>();
    ready = resolve;
    setTimeout(resolve, FIRST_FRAME_LIMIT_MS);
    limitCanvases((el) => dialog.contains(el));
    flushSync(() => {
      idx = project;
    });
    holdScroll(true);
    dialog.showModal();
    closeButton.focus({ preventScroll: true });
    await drawn;
    if (phase !== "waiting" || ready !== resolve) {
      return;
    }
    if (!$calm) {
      limitCanvases(() => false);
      travel = playTogether(plan(project, source), "grow");
      void travel.finished.then(settle);
    }
    phase = "open";
  }

  function settle() {
    if (phase === "open") {
      travel?.clear();
      travel = undefined;
      limitCanvases((el) => dialog.contains(el));
    }
  }

  async function shrink(project: number, target: HTMLElement) {
    const early = travel !== undefined;
    travel?.hold();
    const moves = measureAtRest(
      [outer, middle, inner, heading],
      () => planClosing(plan(project, target), about, early),
    );
    limitCanvases(() => false);
    travel = playTogether(moves, "shrink");
    await travel.finished;
  }

  async function fade() {
    flushSync();
    await Promise.race([
      Promise.allSettled(
        dialog.getAnimations().map((run) => run.finished),
      ),
      new Promise((resolve) => {
        setTimeout(resolve, FADE_LIMIT_MS);
      }),
    ]);
  }

  async function close() {
    if (phase === "closing" || idx === undefined) {
      return;
    }
    const visible = phase === "open";
    phase = visible ? "closing" : "waiting";
    ready = () => {};
    const target = thumbnail(idx);
    const hidden =
      target !== undefined && shownPart(target).height === 0;
    if (idx !== opened || hidden) {
      target?.scrollIntoView({
        block: "center",
        behavior: "instant",
      });
    }
    if (visible && $calm) {
      await fade();
    } else if (visible && target !== undefined) {
      await shrink(idx, target);
    }
    dialog.close();
    travel?.clear();
    travel = undefined;
    idx = undefined;
    phase = "waiting";
    limitCanvases();
    holdScroll(false);
    target?.focus({ preventScroll: true });
  }

  function cancel(e: Event) {
    e.preventDefault();
    void close();
  }

  function step(by: number) {
    if (idx === undefined || phase !== "open" || length < 2) {
      return;
    }
    settle();
    const next = (idx + by + length) % length;
    flushSync(() => {
      idx = next;
    });
    if (!dialog.contains(document.activeElement)) {
      closeButton.focus({ preventScroll: true });
    }
  }

  function holdPage(e: Event) {
    const scrolls = about.scrollHeight > about.clientHeight;
    if (!scrolls || !e.composedPath().includes(about)) {
      e.preventDefault();
    }
  }

  function keys(e: KeyboardEvent) {
    if (SCROLL_KEYS.test(e.key)) {
      holdPage(e);
    }
    if (e.key === "ArrowLeft") {
      step(-1);
    }
    if (e.key === "ArrowRight") {
      step(1);
    }
  }
</script>

<svelte:window onresize={settle} />

<dialog
  bind:this={dialog}
  class={[phase, { calm: $calm }]}
  aria-labelledby="viewer-title"
  oncancel={cancel}
  onkeydown={keys}
  onwheel={holdPage}
>
  <div bind:this={outer} class="window">
    <div bind:this={middle} class="window">
      <div bind:this={inner} class="window">
        {#if idx !== undefined}
          {@render picture(idx, () => ready())}
        {/if}
      </div>
    </div>
  </div>
  <div class="controls">
    <div class="text">
      <div bind:this={heading} class="title">
        {#if idx !== undefined}
          <h2 id="viewer-title">{name(idx)}</h2>
        {/if}
      </div>
      <div bind:this={about} class="about">
        {#if idx !== undefined}
          {@render details(idx)}
        {/if}
      </div>
    </div>
    <button
      bind:this={closeButton}
      class="close notched"
      type="button"
      aria-label="Close"
      onclick={close}
    >
      <Icon name="close" />
    </button>
    <div class="steps">
      {#if length > 1}
        <button
          class="notched"
          type="button"
          aria-label="Previous"
          onclick={() => step(-1)}
        >
          <Icon name="left" />
        </button>
        <button
          class="notched"
          type="button"
          aria-label="Next"
          onclick={() => step(1)}
        >
          <Icon name="right" />
        </button>
      {/if}
    </div>
  </div>
</dialog>

<style>
  dialog {
    position: fixed;
    inset: 0 0 auto;
    overflow: hidden;
    inline-size: 100%;
    block-size: 100lvh;
    max-inline-size: none;
    max-block-size: none;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--color-ink);
    touch-action: pinch-zoom;
  }

  .window {
    overflow: hidden;
    inline-size: 100%;
    block-size: 100%;
    will-change: transform;
  }

  dialog::backdrop {
    background: transparent;
  }

  .waiting {
    opacity: 0;
  }

  .calm {
    transition: opacity var(--motion-quick) var(--ease-settle);
  }

  .calm.closing {
    opacity: 0;
  }

  .controls {
    position: absolute;
    inset: 0 0 auto;
    block-size: 100dvh;
    pointer-events: none;
  }

  .text > *,
  .steps,
  .close {
    pointer-events: auto;
  }

  .text {
    position: absolute;
    inset-block-end: 0;
    max-inline-size: 100%;
  }

  .title {
    inline-size: fit-content;
    max-inline-size: 100%;
    padding-inline: var(--space-4);
    background: var(--color-page);
    font: 600 var(--font-view-title)/1.4 var(--font-pixel);
    font-variant-ligatures: none;
    overflow-wrap: anywhere;
    transform-origin: 0 0;
  }

  h2 {
    font: inherit;
  }

  .about {
    overflow: auto;
    overscroll-behavior: contain;
    max-block-size: 50dvh;
    padding: 0 var(--space-6) var(--space-6) var(--space-4);
    background: var(--color-page);
    touch-action: pan-y pinch-zoom;
  }

  .steps,
  .close {
    position: absolute;
    inset-block-start: var(--space-4);
    opacity: 0;
    transition: opacity var(--motion-quick) var(--ease-settle);
  }

  button {
    position: relative;
    display: grid;
    place-items: center;
    inline-size: var(--touch-size);
    block-size: var(--touch-size);
    background: var(--color-page);
  }

  .open :is(.steps, .close) {
    opacity: 1;
    transition-delay: calc(var(--motion-grow) / 2);
    transition-duration: var(--motion-base);
  }

  .calm :is(.steps, .close) {
    transition-delay: 0ms;
  }

  .close {
    inset-inline-start: var(--space-4);
  }

  .steps {
    display: flex;
    gap: var(--space-2);
    inset-inline-end: var(--space-4);
  }

  @media (hover: hover) and (pointer: fine) {
    button:hover {
      background: var(--color-lapis);
      color: var(--color-on-lapis);
    }
  }
</style>
