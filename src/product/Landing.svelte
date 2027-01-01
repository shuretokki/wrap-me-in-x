<script lang="ts">
  import { onMount } from "svelte";
  import Wordmark from "#lib/components/Wordmark.svelte";
  import { calm } from "#lib/motion.ts";
  import Footer from "#product/Footer.svelte";
  import Head from "#product/Head.svelte";
  import Headline from "#product/Headline.svelte";
  import {
    LOOK_HEIGHT,
    LOOK_WIDTH,
    looks,
  } from "#product/looks/index.ts";
  import { createScene } from "#product/scene/scene.ts";
  import type { Scene } from "#product/scene/scene.ts";
  import Start from "#product/Start.svelte";
  import Turner from "#product/Turner.svelte";

  const steps = [
    ["One page.", "Any look."],
    ["Your work", "comes first."],
    ["Change it", "anytime."],
  ] as const;

  interface Props {
    /** Live address without a path, for a server that knows its own. */
    origin?: string | undefined;
  }

  let { origin }: Props = $props();
  let canvas: HTMLCanvasElement;
  let course: HTMLElement;
  let heading: HTMLElement;
  const rows: Array<HTMLElement> = [];
  let scene = $state.raw<Scene>();
  let drawn = $state(false);
  let flat = $state(false);
  let step = $state(-1);
  let drifts = $state(true);
  let front = $state<string>(looks[0].name);
  let chosen: boolean | undefined;

  function drift(on: boolean) {
    drifts = on;
    scene?.drift(on);
  }

  function choose(on: boolean) {
    chosen = on;
    drift(on);
  }

  onMount(() => {
    const unwatch = calm.subscribe((paused) => {
      drift(chosen ?? !paused);
    });
    scene = createScene(canvas, {
      course,
      heading,
      headline: rows[0] ?? heading,
      looks,
      steps: steps.length,
      onready: () => {
        drawn = true;
      },
      onfail: () => {
        flat = true;
      },
      onfront: (name) => {
        front = name;
      },
      onstep: (next) => {
        step = next;
      },
    });
    flat ||= scene === undefined;
    drift(drifts);
    return () => {
      unwatch();
      scene?.destroy();
    };
  });
</script>

<Head
  title="Wrap me in X: show your work without building a website"
  description="Show your work without building a website. Pick colours, add your projects and publish one page."
  path="/"
  {origin}
/>

<canvas
  bind:this={canvas}
  class={{ gone: flat, strip: step >= 0 }}
  aria-label="Portfolios of eight people, each with its own colours, on a ring round our name"
></canvas>
<main id="top" bind:this={course}>
  <section class="hero">
    <h1 bind:this={heading} class={{ drawn }}>
      <span class="visually-hidden">Wrap me in X</span>
      <Wordmark part="start" />
      <Wordmark part="end" />
    </h1>
    <div class="foot">
      <p>Show your work without building a website.</p>
      {#if !flat}
        <Turner
          {drifts}
          onturn={(pages) => {
            choose(false);
            scene?.nudge(pages);
          }}
          ondrift={choose}
        />
        <p class="visually-hidden" aria-live="polite">
          {drifts ? "" : `Page of ${front}`}
        </p>
      {/if}
    </div>
  </section>
  {#if flat}
    <ul>
      {#each looks as { name, src } (name)}
        <li>
          <img
            {src}
            alt={`Portfolio of ${name}`}
            width={LOOK_WIDTH}
            height={LOOK_HEIGHT}
          />
        </li>
      {/each}
    </ul>
  {/if}
  <section class={["steps", { flat }]}>
    {#each steps as lines, i (i)}
      <div class="step" bind:this={rows[i]}>
        <Headline {lines} on={flat || step === i} />
      </div>
    {/each}
  </section>
  {#if !flat}
    <div class="stops" aria-hidden="true">
      <i></i>
      {#each steps as lines (lines)}
        <i></i>
      {/each}
      <i></i>
    </div>
  {/if}
  <section class="closing">
    <h2>Now wrap<br />yours.</h2>
    <Start large />
    <span class="closing-stop" aria-hidden="true"></span>
  </section>
</main>
<Footer />

<style>
  canvas {
    position: fixed;
    inset: 0;
    z-index: 1;
    inline-size: 100%;
    block-size: 100lvh;
    cursor: grab;
    touch-action: pan-y;
  }

  canvas:active {
    cursor: grabbing;
  }

  .strip,
  .strip:active {
    cursor: auto;
  }

  .gone {
    display: none;
  }

  /* our canvas below takes every drag that no link needs. */
  main {
    position: relative;
    z-index: 2;
    pointer-events: none;
  }

  main :global(:is(a, button)),
  ul {
    pointer-events: auto;
  }

  .hero {
    position: relative;
    block-size: 190lvh;
  }

  h1 {
    display: grid;
    place-content: center;
    justify-items: center;
    block-size: 88lvh;
    font-size: var(--font-title);
  }

  .drawn {
    opacity: 0;
  }

  .foot {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-4);
    position: absolute;
    inset: 0 0 auto;
    block-size: 100svh;
    padding: 0 var(--space-edge) var(--space-5);
    font-size: var(--font-lead);
    line-height: 1.2;
    text-wrap: balance;
  }

  .steps {
    block-size: 330lvh;
  }

  .step {
    position: fixed;
    inset: var(--space-bar) var(--space-edge) auto;
  }

  h2 {
    font: 700 var(--font-closing) / 0.95 var(--font-heading);
    letter-spacing: var(--tracking-large);
  }

  .steps.flat {
    display: grid;
    gap: var(--space-7);
    block-size: auto;
    padding: var(--space-7) var(--space-edge);
  }

  .flat .step {
    position: static;
  }

  ul {
    display: flex;
    gap: var(--space-5);
    overflow-inline: auto;
    overscroll-behavior-inline: contain;
    padding: 0 var(--space-edge);
    list-style: none;
  }

  li {
    flex: none;
  }

  li img {
    inline-size: auto;
    block-size: 60svh;
    border-radius: var(--space-3);
  }

  .closing {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: flex-end;
    gap: var(--space-7);
    min-block-size: 140lvh;
    padding: 0 var(--space-edge);
  }

  .closing::after {
    block-size: var(--covered-height);
    content: "";
  }

  /* one swipe on a phone leads to one stop, however hard it is. */
  .closing-stop {
    position: absolute;
    inset: auto 0 0;
    block-size: var(--line-width);
    scroll-snap-align: end;
    scroll-snap-stop: always;
  }

  @media (prefers-reduced-motion: no-preference) {
    :global(html:has(.closing)) {
      scroll-snap-type: block proximity;
    }
  }

  @media (pointer: coarse) {
    :global(html:has(.stops)) {
      scroll-padding: 0;
      scroll-snap-type: block mandatory;
    }

    /* stops one screen apart move our strip by one page each. */
    .stops {
      display: grid;
      grid-template-rows: 130lvh 100lvh 100lvh;
      position: absolute;
      inset: 0;
    }

    /* a tall stop would let a swipe rest anywhere inside. */
    .stops i {
      block-size: var(--line-width);
      scroll-snap-align: start;
      scroll-snap-stop: always;
    }

    .stops i:nth-last-child(-n + 2) {
      grid-area: 4 / 1;
    }

    .stops i:last-child {
      align-self: end;
      scroll-snap-align: end;
    }

    :global(html:has(.stops)) .closing-stop {
      scroll-snap-align: none;
    }

    .steps:not(.flat) {
      block-size: 240lvh;
    }
  }

  @media (orientation: landscape) {
    h1 {
      grid-auto-flow: column;
      gap: var(--space-word);
      block-size: 88lvh;
    }
  }
</style>
