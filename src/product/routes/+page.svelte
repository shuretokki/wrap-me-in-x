<script lang="ts">
  import { onMount } from "svelte";
  import { calm } from "../../lib/motion";
  import Head from "../Head.svelte";
  import Headline from "../Headline.svelte";
  import { LOOK_HEIGHT, LOOK_WIDTH, looks } from "../looks";
  import { createScene } from "../scene/scene";
  import type { Scene } from "../scene/scene";
  import Start from "../Start.svelte";
  import Turner from "../Turner.svelte";

  const steps = [
    ["One page.", "Any look."],
    ["Your work", "comes first."],
    ["Change it", "anytime."],
  ] as const;

  let canvas: HTMLCanvasElement;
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
  title="wrap me in x"
  description="A portfolio that looks like you. Pick colours, add your work and publish one page."
  path="/"
/>

<canvas
  bind:this={canvas}
  class={{ gone: flat, strip: step >= 0 }}
  aria-label="Portfolios of eight people, each with its own colours, on a ring round our name"
></canvas>
<main>
  <section class="hero">
    <h1 bind:this={heading} class={{ drawn }}>
      <span>wrap me</span>
      <span>in x</span>
    </h1>
    <div class="foot">
      <p>A portfolio that looks like you.</p>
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
  <section class="closing">
    <h2>Now wrap<br />yours.</h2>
    <Start large />
  </section>
</main>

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
    align-content: center;
    block-size: 88lvh;
    font: 600 var(--font-title) / 0.8 var(--font-heading);
    white-space: nowrap;
  }

  h1 span {
    display: block;
    inline-size: max-content;
    margin-inline: auto;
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
    font: 600 var(--font-closing) / 0.9 var(--font-heading);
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
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: flex-end;
    gap: calc(var(--space-10) + var(--space-6));
    min-block-size: 140lvh;
    padding: 0 var(--space-edge) var(--space-7);
  }

  @media (width >= 47.5em) or (orientation: landscape) {
    h1 {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--space-word);
      block-size: 96lvh;
    }

    h1 span {
      margin-inline: 0;
    }
  }
</style>
