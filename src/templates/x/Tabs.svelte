<script module lang="ts">
  export type View = "work" | "media" | "github";
  export interface Tab {
    id: View;
    label: string;
  }
</script>

<script lang="ts">
  import { flushSync } from "svelte";
  import type { Snippet } from "svelte";
  import type { Site } from "#lib/content/schema.ts";
  import { calm, playTogether } from "#lib/motion.ts";
  import { jumpBy, scrollToTop } from "#lib/scroll.ts";
  import MiniAvatar from "./MiniAvatar.svelte";
  import Settings from "./Settings.svelte";

  interface Props {
    privacy?: string | undefined;
    tabs: Array<Tab>;
    view: View;
    topBar: Site["topBar"];
    avatar: string;
    onselect: (view: View) => void;
    children: Snippet;
  }

  let {
    privacy,
    tabs,
    view,
    topBar,
    avatar,
    onselect,
    children,
  }: Props = $props();
  const buttons: Partial<Record<View, HTMLButtonElement>> = {};
  const active = $derived(tabs.findIndex(({ id }) => id === view));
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

  function select(next: View, move = false) {
    if (next === view) {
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
    const end = `translateX(${active * 100}%)`;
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
      ArrowLeft: (active + tabs.length - 1) % tabs.length,
      ArrowRight: (active + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[e.key];
    const tab = next === undefined ? undefined : tabs[next];
    if (tab === undefined) {
      return;
    }
    e.preventDefault();
    select(tab.id);
    buttons[tab.id]?.focus();
  }
</script>

<div {@attach watchTop}></div>
<div
  bind:this={bar}
  class={[
    "bar",
    topBar === "tabs" ? "tabs-only" : "name",
    { stuck, calm: $calm, three: tabs.length === 3 },
  ]}
>
  {#if topBar === "tabs"}
    <button
      class="top shaped"
      type="button"
      aria-label="Back to top"
      onclick={scrollToTop}
    >
      <MiniAvatar src={avatar} />
    </button>
  {/if}
  <div
    class={["tabs", { second: active === 1, third: active === 2 }]}
    role="tablist"
    aria-label="Work"
    tabindex="-1"
    onkeydown={navigate}
  >
    {#each tabs as { id, label } (id)}
      <button
        bind:this={buttons[id]}
        type="button"
        id={`tab-${id}`}
        role="tab"
        aria-controls="content"
        aria-selected={view === id}
        tabindex={view === id ? 0 : -1}
        onclick={(e) => select(id, e.detail > 0)}
      >
        {label}
      </button>
    {/each}
    <span class="indicator" bind:this={indicator} aria-hidden="true"
    ></span>
  </div>
  {#if topBar === "tabs"}
    <Settings {privacy} />
  {/if}
</div>
<div
  bind:this={panel}
  id="content"
  tabindex="-1"
  class="work"
  role="tabpanel"
  aria-labelledby={`tab-${view}`}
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
    /* our content policy blocks style attributes on a drawn page. */
    --tab-count: 2;
    --tab-active: 0%;

    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--tab-count), minmax(0, 1fr));
  }

  .three .tabs {
    --tab-count: 3;
  }

  .tabs.second {
    --tab-active: 100%;
  }

  .tabs.third {
    --tab-active: 200%;
  }

  :is(.name, .three) .tabs {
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

  .tabs-only.three .top {
    position: static;
    flex: none;
    margin-inline-start: var(--space-2);
  }

  .tabs-only.stuck:not(:where(.three)) .tabs {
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

  .three [role="tab"] {
    overflow: hidden;
    padding-inline: var(--space-1);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .indicator {
    position: absolute;
    inset-inline-start: 0;
    inset-block-end: var(--space-line-offset);
    display: grid;
    justify-items: center;
    inline-size: calc(100% / var(--tab-count));
    transform: translateX(var(--tab-active));
    pointer-events: none;
  }

  .indicator::after {
    inline-size: min(100%, var(--indicator-width));
    block-size: var(--space-1);
    background: var(--color-accent);
    content: "";
  }

  @media (width < 26em) {
    .tabs-only.three .top {
      margin-inline-start: 0;
    }

    .tabs-only.three [role="tab"] {
      padding-inline: 0;
      font-size: var(--font-note);
    }
  }

  @media (hover: hover) and (pointer: fine) {
    [role="tab"]:hover {
      background: var(--color-raised);
    }
  }
</style>
