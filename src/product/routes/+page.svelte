<script lang="ts">
  import { onMount } from "svelte";
  import Head from "../Head.svelte";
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
  let scene = $state.raw<Scene>();
  let drawn = $state(false);
  let flat = $state(false);
  let step = $state(-1);
  let drifts = $state(true);

  onMount(() => {
    drifts = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    scene = createScene(canvas, {
      heading,
      looks,
      steps: steps.length,
      onready: () => {
        drawn = true;
      },
      onfail: () => {
        flat = true;
      },
      onstep: (next) => {
        step = next;
      },
    });
    flat ||= scene === undefined;
    return () => scene?.destroy();
  });
</script>

<Head
  title="wrap me in x"
  description="A portfolio that looks like you. Pick colours, add your work and publish one page."
  path="/"
/>

<canvas
  bind:this={canvas}
  class={{ gone: flat }}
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
          onturn={(pages) => scene?.nudge(pages)}
          ondrift={(on) => {
            drifts = on;
            scene?.drift(on);
          }}
        />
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
      <h2 class={{ on: flat || step === i }}>
        {#each lines as line (line)}
          <span><span>{line}</span></span>
        {/each}
      </h2>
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
    font-weight: 400;
    font-size: var(--font-title);
    line-height: 0.8;
    letter-spacing: var(--track-title);
    text-align: center;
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
    line-height: 1.15;
    letter-spacing: var(--track-text);
  }

  .steps {
    block-size: 330lvh;
  }

  h2 {
    font-weight: 400;
    font-size: var(--font-headline);
    line-height: 0.92;
    letter-spacing: var(--track-title);
  }

  .closing h2 {
    font-size: var(--font-closing);
  }

  .steps h2 {
    position: fixed;
    inset: var(--space-bar) var(--space-edge) auto;
  }

  .steps h2 > span {
    display: block;
    overflow: clip;
    margin-block-end: calc(-1 * var(--space-5));
    padding-block-end: var(--space-5);
  }

  .steps span > span {
    display: block;
    transform: translateY(-120%);
    transition: transform var(--motion-leave) var(--ease-in);
  }

  .steps .on span > span {
    transform: none;
    transition: transform var(--motion-arrive) var(--motion-leave)
      var(--ease-out);
  }

  .steps.flat {
    display: grid;
    gap: var(--space-7);
    block-size: auto;
    padding: var(--space-7) var(--space-edge);
  }

  .steps.flat h2 {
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

  img {
    inline-size: auto;
    block-size: 60svh;
    border-radius: var(--space-3);
  }

  .closing {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: flex-end;
    gap: var(--space-6);
    min-block-size: 140lvh;
    padding: 0 var(--space-edge) var(--space-7);
  }

  @media (height < 30em) {
    .steps h2 > span {
      display: inline-block;
      margin-inline-end: var(--space-2);
    }
  }

  @media (width >= 47.5em) or (orientation: landscape) {
    h1 {
      block-size: 100lvh;
    }

    h1 span {
      display: inline-block;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .steps span > span {
      transition: none;
    }
  }
</style>
