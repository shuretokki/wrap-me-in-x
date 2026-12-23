<script lang="ts">
  import { flushSync } from "svelte";
  import type { Snippet } from "svelte";
  import { animate } from "../../lib/motion";

  interface Props {
    media: boolean;
    onselect: (media: boolean) => void;
    children: Snippet;
  }

  let { media, onselect, children }: Props = $props();
  let projectsTab: HTMLButtonElement;
  let mediaTab: HTMLButtonElement;
  let bar: HTMLElement;
  let indicator: HTMLElement;
  let panel: HTMLElement;
  let slide: ReturnType<typeof animate> | undefined;

  /**
   * Find where our sticky tabs end.
   *
   * @returns Distance from a window's top in CSS pixels.
   */
  export function bottom() {
    return bar.getBoundingClientRect().bottom;
  }

  function select(next: boolean, move = false) {
    if (next === media) {
      return;
    }
    const start = getComputedStyle(indicator).transform;
    slide?.cancel();
    const top = panel.getBoundingClientRect().top;
    const offset = bottom();
    if (top < offset) {
      window.scrollBy(0, top - offset);
    }
    flushSync(() => onselect(next));
    if (!move) {
      return;
    }
    const run = animate(
      indicator,
      { transform: [start, next ? "translateX(100%)" : "translateX(0)"] },
    );
    slide = run;
    if (run !== undefined) {
      void run.finished.then(run.cancel);
    }
  }

  function navigate(e: KeyboardEvent) {
    const next = {
      ArrowLeft: !media,
      ArrowRight: !media,
      Home: false,
      End: true,
    }[e.key];
    if (next === undefined) {
      return;
    }
    e.preventDefault();
    select(next);
    (next ? mediaTab : projectsTab).focus();
  }
</script>

<div
  bind:this={bar}
  class="tabs"
  role="tablist"
  aria-label="Work"
  tabindex="-1"
  onkeydown={navigate}
>
  <button
    bind:this={projectsTab}
    type="button"
    id="tab-projects"
    role="tab"
    aria-controls="work"
    aria-selected={!media}
    tabindex={media ? -1 : 0}
    onclick={(e) => select(false, e.detail > 0)}
  >
    Projects
  </button>
  <button
    bind:this={mediaTab}
    type="button"
    id="tab-media"
    role="tab"
    aria-controls="work"
    aria-selected={media}
    tabindex={media ? 0 : -1}
    onclick={(e) => select(true, e.detail > 0)}
  >
    Media
  </button>
  <span
    class={["indicator", { media }]}
    bind:this={indicator}
    aria-hidden="true"
  ></span>
</div>
<div
  bind:this={panel}
  id="work"
  class="work"
  role="tabpanel"
  aria-labelledby={media ? "tab-media" : "tab-projects"}
>
  {@render children()}
</div>

<style>
  .tabs {
    position: sticky;
    z-index: 3;
    inset-block-start: calc(var(--space-name-bar) + var(--space-line-offset));
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    background: var(--color-page);
    border-block-end: var(--line-width) solid var(--color-line);
  }

  .work {
    display: flex;
    flex-direction: column;
    min-block-size: calc(100lvh - var(--bars-height));
  }

  button {
    block-size: var(--tab-height);
    color: var(--color-soft);
    font: 500 var(--font-action)/1 var(--font-pixel);
  }

  [aria-selected="true"] {
    color: var(--color-ink);
    font-weight: 700;
  }

  .indicator {
    position: absolute;
    inset-inline-start: 0;
    inset-block-end: var(--space-line-offset);
    display: grid;
    justify-items: center;
    inline-size: 50%;
    transform: translateX(0);
    pointer-events: none;
  }

  .indicator.media {
    transform: translateX(100%);
  }

  .indicator::after {
    inline-size: var(--indicator-width);
    block-size: var(--space-1);
    background: var(--color-lapis);
    content: "";
  }

  @media (hover: hover) and (pointer: fine) {
    button:hover {
      background: var(--color-raised);
    }
  }
</style>
