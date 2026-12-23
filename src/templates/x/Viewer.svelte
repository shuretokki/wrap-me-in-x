<script lang="ts">
  import { flushSync } from "svelte";
  import type { Snippet } from "svelte";
  import { matchTitle } from "../../lib/ink/caption";
  import { limitCanvases } from "../../lib/ink/frames";
  import { windowShift } from "../../lib/ink/zoom";
  import { calm, playTogether } from "../../lib/motion";
  import type { Move } from "../../lib/motion";
  import Icon from "./Icon.svelte";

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
  const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"]);
  const FADE_LIMIT_MS = 300;
  const SHOW_SHARE = 0.12;
  const WORDS_SHARE = 0.7;
  let { idx = $bindable(), length, name, thumbnail, title, ceiling, picture, details }: Props = $props();
  let dialog: HTMLDialogElement;
  let outer: HTMLDivElement;
  let middle: HTMLDivElement;
  let inner: HTMLDivElement;
  let heading: HTMLHeadingElement;
  let about: HTMLDivElement;
  let closeButton: HTMLButtonElement;
  let phase = $state<"waiting" | "open" | "closing">("waiting");
  let opened: number | undefined;
  let ready = () => {};
  let travel: ReturnType<typeof playTogether> | undefined;

  function visibleBox(el: HTMLElement) {
    const { left, top, bottom, width } = el.getBoundingClientRect();
    const start = Math.min(Math.max(top, ceiling()), dialog.clientHeight);
    const end = Math.max(start, Math.min(bottom, dialog.clientHeight));
    return { left, top: start, width, height: end - start };
  }

  function planMoves(project: number, source: HTMLElement): Array<Move> {
    const shift = windowShift({ width: dialog.clientWidth, height: dialog.clientHeight }, visibleBox(source));
    const small = title(project);
    const start = [
      { element: outer, transform: shift.outer },
      { element: middle, transform: shift.middle },
      { element: inner, transform: shift.picture },
      { element: heading, transform: small === undefined ? "none" : matchTitle(heading, small) },
    ];
    const moves = start.map(({ element, transform }) => ({
      element,
      frames: [{ transform }, { transform: "none" }],
    }));
    const shows = [outer, heading].map((element) => ({
      element,
      frames: [{ opacity: 0 }, { opacity: 1, offset: SHOW_SHARE }, { opacity: 1 }],
    }));
    const words = { element: about, frames: [{ opacity: 0 }, { opacity: 0, offset: WORDS_SHARE }, { opacity: 1 }] };
    return [...moves, ...shows, words];
  }

  function leave({ element, frames }: Move, early: boolean): Move {
    if (early && frames[0]?.["opacity"] !== undefined) {
      return { element, frames: [{ opacity: 0 }] };
    }
    if (element === about) {
      return { element, frames: [{ opacity: 0, offset: 1 - WORDS_SHARE }, { opacity: 0 }] };
    }
    return frames[0]?.["opacity"] === undefined
      ? { element, frames: frames.slice(0, 1) }
      : { element, frames: [{ opacity: 1, offset: 1 - SHOW_SHARE }, { opacity: 0 }] };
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
    const { promise: drawn, resolve } = Promise.withResolvers<void>();
    ready = resolve;
    setTimeout(resolve, FIRST_FRAME_LIMIT_MS);
    limitCanvases((el) => dialog.contains(el));
    flushSync(() => { idx = project; });
    dialog.showModal();
    closeButton.focus({ preventScroll: true });
    await drawn;
    if (phase !== "waiting" || ready !== resolve) {
      return;
    }
    if (!$calm) {
      limitCanvases(() => false);
      travel = playTogether(planMoves(project, source), "grow");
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
    const held = [outer, middle, inner, heading].map((el) => el.style.transform);
    for (const el of [outer, middle, inner, heading]) {
      el.style.transform = "";
    }
    const moves = planMoves(project, target).map((move) => leave(move, early));
    for (const [i, el] of [outer, middle, inner, heading].entries()) {
      el.style.transform = held[i] ?? "";
    }
    limitCanvases(() => false);
    travel = playTogether(moves, "shrink");
    await travel.finished;
  }

  async function fade() {
    flushSync();
    await Promise.race([
      Promise.allSettled(dialog.getAnimations().map((run) => run.finished)),
      new Promise((resolve) => { setTimeout(resolve, FADE_LIMIT_MS); }),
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
    const hidden = target !== undefined && visibleBox(target).height === 0;
    if (idx !== opened || hidden) {
      target?.scrollIntoView({ block: "center", behavior: "instant" });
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
    flushSync(() => { idx = next; });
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
    if (SCROLL_KEYS.has(e.key)) {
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

<dialog bind:this={dialog} class={[phase, { calm: $calm }]} aria-labelledby="viewer-title" oncancel={cancel} onkeydown={keys} onwheel={holdPage}>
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
      <h2 bind:this={heading} id="viewer-title">{idx === undefined ? "" : name(idx)}</h2>
      <div bind:this={about} class="about">
        {#if idx !== undefined}
          {@render details(idx)}
        {/if}
      </div>
    </div>
    <button bind:this={closeButton} class="close notched" type="button" aria-label="Close" onclick={close}>
      <Icon name="close" />
    </button>
    <div class="steps">
      {#if length > 1}
        <button class="notched" type="button" aria-label="Previous" onclick={() => step(-1)}>
          <Icon name="left" />
        </button>
        <button class="notched" type="button" aria-label="Next" onclick={() => step(1)}>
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

  h2 {
    inline-size: fit-content;
    max-inline-size: 100%;
    padding-inline: var(--space-4);
    background: var(--color-page);
    font: 600 var(--font-view-title)/1.4 var(--font-pixel);
    font-variant-ligatures: none;
    overflow-wrap: anywhere;
    transform-origin: 0 0;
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
