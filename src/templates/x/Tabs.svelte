<script lang="ts">
  import { flushSync } from "svelte";
  import type { Snippet } from "svelte";
  import { calm, playTogether } from "../../lib/motion";
  import type { Site } from "../../lib/content/schema";
  import { jumpBy, scrollToTop } from "../../lib/scroll";
  import MiniAvatar from "./MiniAvatar.svelte";
  import Settings from "./Settings.svelte";

  interface Props {
    /** Name of a tab that lists work. */
    label: string;
    media: boolean;
    topBar: Site["topBar"];
    avatar: string;
    onselect: (media: boolean) => void;
    children: Snippet;
  }

  let { label, media, topBar, avatar, onselect, children }: Props =
    $props();
  let workTab: HTMLButtonElement;
  let mediaTab: HTMLButtonElement;
  let bar: HTMLElement;
  let stuck = $state(false);
  let indicator: HTMLElement;
  let panel: HTMLElement;
  let slide: ReturnType<typeof playTogether> | undefined;

  function watchTop(el: HTMLElement) {
    const watch = new IntersectionObserver(
      (entries) => {
        stuck = entries.at(-1)?.isIntersecting === false;
      },
      { rootMargin: "0px 0px 1000%" },
    );
    watch.observe(el);
    return () => watch.disconnect();
  }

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
    slide?.clear();
    const top = panel.getBoundingClientRect().top;
    const offset = bottom();
    if (top < offset) {
      jumpBy(top - offset);
    }
    flushSync(() => onselect(next));
    if (!move || $calm) {
      return;
    }
    const end = next ? "translateX(100%)" : "translateX(0)";
    const frames = [{ transform: start }, { transform: end }];
    const run = playTogether(
      [{ element: indicator, frames }],
      "base",
      "settle",
    );
    slide = run;
    void run.finished.then(run.clear);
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
    (next ? mediaTab : workTab).focus();
  }
</script>

<div {@attach watchTop}></div>
<div
  bind:this={bar}
  class={[
    "bar",
    topBar === "tabs" ? "tabs-only" : "name",
    { stuck, calm: $calm },
  ]}
>
  {#if topBar === "tabs"}
    <button
      class="top notched"
      type="button"
      aria-label="Back to top"
      onclick={scrollToTop}
    >
      <MiniAvatar src={avatar} />
    </button>
  {/if}
  <div
    class="tabs"
    role="tablist"
    aria-label="Work"
    tabindex="-1"
    onkeydown={navigate}
  >
    <button
      bind:this={workTab}
      type="button"
      id="tab-work"
      role="tab"
      aria-controls="content"
      aria-selected={!media}
      tabindex={media ? -1 : 0}
      onclick={(e) => select(false, e.detail > 0)}
    >
      {label}
    </button>
    <button
      bind:this={mediaTab}
      type="button"
      id="tab-media"
      role="tab"
      aria-controls="content"
      aria-selected={media}
      tabindex={media ? 0 : -1}
      onclick={(e) => select(true, e.detail > 0)}
    >
      Pictures
    </button>
    <span
      class={["indicator", { media }]}
      bind:this={indicator}
      aria-hidden="true"
    ></span>
  </div>
  {#if topBar === "tabs"}
    <Settings />
  {/if}
</div>
<div
  bind:this={panel}
  id="content"
  tabindex="-1"
  class="work"
  role="tabpanel"
  aria-labelledby={media ? "tab-media" : "tab-work"}
>
  {@render children()}
</div>

<style>
  .bar {
    position: sticky;
    z-index: 3;
    inset-block-start: var(--space-line-offset);
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: var(--color-page);
    border-block-end: var(--line-width) solid var(--color-line);
  }

  .bar.tabs-only {
    padding-inline-end: var(--space-2);
  }

  .bar.name {
    inset-block-start: calc(
      var(--space-name-bar) + var(--space-line-offset)
    );
  }

  .tabs {
    position: relative;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .name .tabs {
    flex: 1;
  }

  .top {
    position: absolute;
    inset-inline-start: var(--space-3);
    display: grid;
    place-items: center;
    inline-size: var(--touch-size);
    block-size: var(--touch-size);
    visibility: hidden;
    opacity: 0;
    transform: scale(0.5);
  }

  .stuck .top {
    visibility: visible;
    opacity: 1;
    transform: none;
  }

  .tabs-only.stuck .tabs {
    transform: translateX(
      calc(var(--space-10) + var(--space-4) + var(--space-1))
    );
  }

  .bar:not(.calm) :is(.top, .tabs) {
    /* stylelint-disable-next-line plugin/no-low-performance-animation-properties -- visibility switches once per https://developer.mozilla.org/en-US/docs/Web/CSS/visibility */
    transition-property: opacity, transform, visibility;
    transition-duration: var(--motion-base);
    transition-timing-function: var(--ease-settle);
  }

  .work {
    display: flex;
    flex-direction: column;
    min-block-size: calc(
      100lvh - var(--space-name-bar) - var(--tab-height)
    );
  }

  [role="tab"] {
    block-size: var(--tab-height);
    padding-inline: var(--space-4);
    color: var(--color-soft);
    font: 500 var(--font-action)/1 var(--font-button);
  }

  [aria-selected="true"] {
    color: var(--color-ink);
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
    background: var(--color-accent);
    content: "";
  }

  @media (hover: hover) and (pointer: fine) {
    [role="tab"]:hover {
      background: var(--color-raised);
    }
  }
</style>
