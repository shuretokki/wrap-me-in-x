<script lang="ts">
  import { flushSync } from "svelte";
  import type { Snippet } from "svelte";
  import { limitCanvases } from "../../lib/ink/frames";
  import { calm, playTogether } from "../../lib/motion";
  import { holdScroll } from "../../lib/scroll";
  import { swipe } from "./swipe";
  import ViewerButtons from "./ViewerButtons.svelte";
  import ViewerProjects from "./ViewerProjects.svelte";
  import ViewerText from "./ViewerText.svelte";
  import {
    measureAtRest,
    planClosing,
    planOpening,
    visibleBox,
  } from "./travel";

  interface Props {
    idx: number | undefined;
    length: number;
    /** Which project holds a picture. */
    project: (idx: number) => number;
    name: (idx: number) => string;
    titled?: (idx: number) => boolean;
    /** Width divided by height of a picture. */
    ratio: (idx: number) => number;
    thumbnail: (idx: number) => HTMLElement | undefined;
    title: (idx: number) => HTMLElement | undefined;
    ceiling: () => number;
    picture: Snippet<[number, () => void]>;
    details: Snippet<[number]>;
  }

  const FIRST_FRAME_LIMIT_MS = 250;
  const SCROLL_KEYS = /^(?:Arrow(?:Up|Down)|Page(?:Up|Down)|Home|End)$/;
  const FADE_LIMIT_MS = 300;
  let {
    idx = $bindable(),
    length,
    project: projectOf,
    name,
    titled = () => true,
    ratio,
    thumbnail,
    title,
    ceiling,
    picture,
    details,
  }: Props = $props();
  let dialog: HTMLDialogElement;
  let paper: HTMLDivElement;
  let outer: HTMLDivElement;
  let middle: HTMLDivElement;
  let inner: HTMLDivElement;
  let text: ReturnType<typeof ViewerText>;
  let buttons: ReturnType<typeof ViewerButtons>;
  let phase = $state<"waiting" | "open" | "closing">("waiting");
  let opened: number | undefined;
  let ready = () => {};
  let travel: ReturnType<typeof playTogether> | undefined;

  const all = $derived(Array.from({ length }, (_, i) => i));
  /** Pictures of an open project. */
  const own = $derived(
    all.filter(
      (i) => idx !== undefined && projectOf(i) === projectOf(idx),
    ),
  );
  const covers = $derived(
    all.filter((i) => i === 0 || projectOf(i) !== projectOf(i - 1)),
  );

  function neighbour(by: number) {
    const at = covers.indexOf(own[0] ?? 0);
    return covers.at((at + by) % covers.length) ?? 0;
  }

  const shownPart = (el: HTMLElement) =>
    visibleBox(el, ceiling(), dialog.clientHeight);

  function plan(project: number, source: HTMLElement) {
    return planOpening(
      { paper, outer, middle, inner, ...text.parts() },
      {
        frame: outer.getBoundingClientRect(),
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
    const { promise: drawn, resolve } = Promise.withResolvers<void>();
    ready = resolve;
    setTimeout(resolve, FIRST_FRAME_LIMIT_MS);
    limitCanvases((el) => dialog.contains(el));
    flushSync(() => {
      idx = project;
    });
    holdScroll(true);
    dialog.showModal();
    buttons.focus();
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
    const { heading, about } = text.parts();
    const moves = measureAtRest([outer, middle, inner, heading], () =>
      planClosing(plan(project, target), [about, paper], early),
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

  // a picture can vanish while somebody edits this page.
  $effect(() => {
    if (idx !== undefined && idx >= length) {
      void close();
    }
  });

  function cancel(e: Event) {
    e.preventDefault();
    void close();
  }

  function show(next: number) {
    settle();
    flushSync(() => {
      idx = next;
    });
    if (!dialog.contains(document.activeElement)) {
      buttons.focus();
    }
  }

  function step(by: number) {
    if (idx !== undefined && phase === "open" && own.length > 1) {
      const at = own.indexOf(idx);
      show(own.at((at + by) % own.length) ?? idx);
    }
  }

  function stepProject(by: number) {
    if (phase === "open" && covers.length > 1) {
      show(neighbour(by));
      text.parts().about.scrollTop = 0;
    }
  }

  function holdPage(e: Event) {
    const { about } = text.parts();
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
    const reading = e.composedPath().includes(text.parts().about);
    if (e.key === "ArrowUp" && !reading) {
      stepProject(-1);
    }
    if (e.key === "ArrowDown" && !reading) {
      stepProject(1);
    }
  }
</script>

<svelte:window onresize={settle} />

<dialog
  bind:this={dialog}
  class={[phase, { calm: $calm }]}
  aria-label={idx === undefined ? "Picture viewer" : name(idx)}
  oncancel={cancel}
  onkeydown={keys}
  onwheel={holdPage}
  {@attach swipe(step, stepProject)}
>
  <div bind:this={paper} class="paper"></div>
  <div class="controls">
    <div
      class="stage"
      style:--picture-ratio={idx === undefined ? undefined : ratio(idx)}
    >
      <div bind:this={outer} class="frame">
        <div bind:this={middle} class="window">
          <div bind:this={inner} class="window">
            {#if idx !== undefined}
              {@render picture(idx, () => ready())}
            {/if}
          </div>
        </div>
      </div>
      <ViewerButtons
        bind:this={buttons}
        shown={phase === "open"}
        several={own.length > 1}
        onclose={close}
        onstep={step}
      />
    </div>
    <ViewerText
      bind:this={text}
      name={idx !== undefined && titled(idx) ? name(idx) : undefined}
    >
      {#if idx !== undefined}{@render details(idx)}{/if}
    </ViewerText>
    {#if covers.length > 1 && idx !== undefined}
      <ViewerProjects
        shown={phase === "open"}
        previous={name(neighbour(-1))}
        next={name(neighbour(1))}
        place={own.length > 1
          ? `${own.indexOf(idx) + 1} / ${own.length}`
          : undefined}
        onstep={stepProject}
      />
    {/if}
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

  .paper {
    position: absolute;
    inset: 0;
    background: var(--color-page);
  }

  .stage {
    --picture-ratio: 1;

    display: grid;
    place-items: center;
    min-block-size: 0;
    position: relative;
    container-type: size;
  }

  .frame {
    overflow: hidden;
    inline-size: min(100cqi, 100cqb * var(--picture-ratio));
    aspect-ratio: var(--picture-ratio);
    pointer-events: auto;
    will-change: transform;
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
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto auto;
    block-size: 100svh;
    pointer-events: none;
  }

  .controls > :global(nav) {
    pointer-events: auto;
  }

  @media (orientation: landscape) and (height < 30em) {
    .controls {
      grid-template:
        "text stage" minmax(0, 1fr) "nav nav" auto / minmax(0, 1fr)
        minmax(0, 2fr);
    }

    .stage {
      grid-area: stage;
    }

    .controls > :global(nav) {
      grid-area: nav;
    }
  }
</style>
