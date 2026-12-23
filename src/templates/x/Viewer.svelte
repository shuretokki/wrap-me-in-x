<script lang="ts">
  import { flushSync } from "svelte";
  import type { Snippet } from "svelte";
  import { writable } from "svelte/store";
  import type { Readable } from "svelte/store";
  import { matchTitles, placeCaption } from "../../lib/ink/caption";
  import type { Caption } from "../../lib/ink/caption";
  import { notchedWindow, windowGaps } from "../../lib/ink/zoom";
  import type { Zoom } from "../../lib/ink/zoom";
  import { animateValue, calm } from "../../lib/motion";
  import Icon from "./Icon.svelte";

  interface Props {
    idx: number | undefined;
    length: number;
    thumbnail: (idx: number) => HTMLElement | undefined;
    title: (idx: number) => HTMLElement | undefined;
    ceiling: () => number;
    picture: Snippet<[number, Readable<Zoom | undefined>, () => void]>;
    details: Snippet<[number]>;
  }

  const HIDDEN_CAPTION_SCALE = 0.6;
  const FIRST_FRAME_LIMIT_MS = 250;
  const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"]);
  const FADE_LIMIT_MS = 300;
  let { idx = $bindable(), length, thumbnail, title, ceiling, picture, details }: Props = $props();
  let dialog: HTMLDialogElement;
  let controls: HTMLDivElement;
  let closeButton: HTMLButtonElement;
  let text: HTMLDivElement;
  let steps: HTMLDivElement;
  let phase = $state<"waiting" | "open" | "closing">("waiting");
  let opened: number | undefined;
  let notch = 0; // px
  let edge = 0; // px
  let caption: Caption | undefined;
  let ready = () => {};
  let growth: ReturnType<typeof animateValue> | undefined;
  const zoom = writable<Zoom | undefined>();

  function outline(el: HTMLElement) {
    const box = el.getBoundingClientRect();
    return { left: Math.round(box.left), top: Math.round(box.top), width: box.width, height: box.height };
  }

  function place(shot: Zoom) {
    zoom.set(shot);
    const gaps = windowGaps(dialog.getBoundingClientRect(), shot);
    const { top, right, left } = gaps;
    const rest = 1 - shot.progress;
    dialog.style.clipPath = rest === 0 ? "" : notchedWindow(gaps, notch * rest, edge * rest);
    closeButton.style.transform = `translate(${left}px, ${top}px)`;
    steps.style.transform = `translate(${-right}px, ${top}px)`;
    if (shot.progress === 1 || caption === undefined) {
      text.style.transform = "";
      text.style.clipPath = "";
      return;
    }
    const home = { x: text.offsetLeft, y: controls.offsetHeight - text.offsetHeight, width: text.offsetWidth };
    Object.assign(text.style, placeCaption(caption, home, shot.progress));
  }

  function startCaption(project: number, from: Zoom["from"]) {
    const small = title(project);
    caption = (small === undefined ? undefined : matchTitles(text, small)) ?? {
      x: from.left,
      y: from.top + from.height,
      scale: HIDDEN_CAPTION_SCALE,
      width: text.offsetWidth,
    };
  }

  function grow(from: Zoom["from"], to: 0 | 1) {
    growth?.stop();
    growth = animateValue([$zoom?.progress ?? 0, to], to === 1 ? "grow" : "shrink", (progress) => place({ from, progress }));
    return growth.finished;
  }

  /**
   * Open one project and grow its picture from its thumbnail.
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
    const from = outline(source);
    notch = Number.parseFloat(getComputedStyle(dialog).getPropertyValue("--space-1"));
    edge = ceiling();
    opened = project;
    const shot = { from, progress: $calm ? 1 : 0 };
    zoom.set(shot);
    const { promise: drawn, resolve } = Promise.withResolvers<void>();
    ready = resolve;
    setTimeout(resolve, FIRST_FRAME_LIMIT_MS);
    flushSync(() => { idx = project; });
    dialog.showModal();
    startCaption(project, from);
    place(shot);
    closeButton.focus({ preventScroll: true });
    await drawn;
    if (phase === "waiting" && ready === resolve) {
      phase = "open";
      if ($zoom?.progress !== 1) {
        void grow(from, 1);
      }
    }
  }

  async function close() {
    if (phase === "closing" || idx === undefined) {
      return;
    }
    const visible = phase === "open";
    phase = visible ? "closing" : "waiting";
    ready = () => {};
    const target = thumbnail(idx);
    if (idx !== opened) {
      target?.scrollIntoView({ block: "center", behavior: "instant" });
    }
    if (visible) {
      if ($calm) {
        flushSync();
        await Promise.race([
          Promise.allSettled(dialog.getAnimations().map((run) => run.finished)),
          new Promise((resolve) => { setTimeout(resolve, FADE_LIMIT_MS); }),
        ]);
      } else if (target !== undefined) {
        const from = outline(target);
        edge = ceiling();
        startCaption(idx, from);
        await grow(from, 0);
      }
    }
    dialog.close();
    dialog.style.clipPath = "";
    idx = undefined;
    phase = "waiting";
    target?.focus({ preventScroll: true });
  }

  function cancel(e: Event) {
    e.preventDefault();
    void close();
  }

  function step(by: number) {
    if (idx === undefined || phase === "closing" || length < 2) {
      return;
    }
    if ($zoom !== undefined && $zoom.progress < 1) {
      growth?.stop();
      place({ ...$zoom, progress: 1 });
    }
    const next = (idx + by + length) % length;
    flushSync(() => { idx = next; });
    if (!dialog.contains(document.activeElement)) {
      closeButton.focus({ preventScroll: true });
    }
  }

  function holdPage(e: Event) {
    const scrolls = text.scrollHeight > text.clientHeight;
    if (!scrolls || !e.composedPath().includes(text)) {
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

<dialog bind:this={dialog} class={[phase, { calm: $calm }]} aria-labelledby="viewer-title" oncancel={cancel} onkeydown={keys} onwheel={holdPage}>
  {#if idx !== undefined}
    {@render picture(idx, zoom, () => ready())}
  {/if}
  <div bind:this={controls} class="controls">
    <div bind:this={text} class="text">
      {#if idx !== undefined}
        {@render details(idx)}
      {/if}
    </div>
    <button bind:this={closeButton} class="close notched" type="button" aria-label="Close" onclick={close}>
      <Icon name="close" />
    </button>
    <div bind:this={steps} class="steps">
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
    background: var(--color-page);
    color: var(--color-ink);
    touch-action: pinch-zoom;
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

  .text,
  .steps,
  .close {
    pointer-events: auto;
  }

  .text {
    position: absolute;
    inset-inline-start: calc(-1 * var(--space-4));
    inset-block-end: 0;
    max-inline-size: calc(100% + var(--space-4));
    max-block-size: 70%;
    overflow: auto;
    overscroll-behavior: contain;
    transform-origin: 0 0;
    touch-action: pan-y pinch-zoom;
    padding: 0 var(--space-6) var(--space-6) calc(2 * var(--space-4));
    background: var(--color-page);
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
