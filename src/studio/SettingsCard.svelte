<script lang="ts">
  import type { Snippet } from "svelte";
  import Glyph from "./Glyph.svelte";

  let {
    name,
    parent,
    content = $bindable(),
    onback,
    onclose,
    actions,
    children,
  }: {
    name: string;
    parent: string | undefined;
    content: HTMLElement | undefined;
    onback: () => void;
    onclose: () => void;
    actions?: Snippet;
    children: Snippet;
  } = $props();

  const typingField = [
    "textarea",
    "input:not([type])",
    'input[type="text"]',
    'input[type="url"]',
    'input[type="email"]',
    'input[type="tel"]',
    'input[type="number"]',
  ].join(",");
  let typing = $state(false);
  let holding = false;

  function resize() {
    if (holding) {
      return;
    }
    const el = document.activeElement;
    typing =
      el !== null &&
      el.matches(typingField) &&
      content?.contains(el) === true &&
      // a dialog brings its own room for a keyboard.
      el.closest("dialog") === null;
  }

  function release() {
    if (holding) {
      requestAnimationFrame(() => {
        holding = false;
        resize();
      });
    }
  }

  function depart(el: HTMLElement) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return { duration: 0 };
    }
    const style = getComputedStyle(el);
    const duration = Number.parseFloat(
      style.getPropertyValue("--motion-base"),
    );
    return {
      duration,
      css: (t: number, u: number) =>
        `transform: translateY(calc(${u} * var(--space-4)));` +
        `opacity: ${t}`,
    };
  }
</script>

<svelte:window
  onpointerup={release}
  onpointercancel={(e) => {
    if (e.pointerType !== "touch") {
      release();
    }
  }}
  ontouchend={release}
  ontouchcancel={release}
  onblur={release}
/>
<aside
  class={["panel", { typing, editing: parent !== undefined }]}
  aria-label="Studio settings"
  onfocusin={resize}
  onfocusout={() => setTimeout(resize, 0)}
  onpointerdowncapture={() => {
    // keep card geometry until a press or drag releases.
    holding = typing;
  }}
  out:depart
>
  <div class="head">
    {#if parent !== undefined}
      <button
        class="back"
        type="button"
        aria-label={`Back to ${parent}`}
        onclick={onback}><Glyph name="chevron" /></button
      >
    {/if}
    <h2 tabindex="-1" data-settings-title>{name}</h2>
    {@render actions?.()}
    <button type="button" aria-label="Close settings" onclick={onclose}>
      <Glyph name="close" />
    </button>
  </div>
  <div class="content" bind:this={content}>
    {@render children()}
  </div>
</aside>

<style>
  .panel {
    position: absolute;
    z-index: 1;
    inset-block-end: calc(var(--space-tab-bar-height) + var(--space-6));
    inset-inline: var(--space-3);
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    grid-template-columns: minmax(0, 1fr);
    overflow: clip;
    max-inline-size: var(--frame-card-narrow-max-width);
    max-block-size: min(
      var(--frame-card-stage-height-share),
      var(--frame-card-narrow-max-height)
    );
    margin-inline: auto;
    border: var(--line-width) solid var(--color-line);
    border-radius: var(--space-6);
    background: var(--color-page);
    translate: 0 calc(-1 * env(safe-area-inset-bottom));
    animation: open-card var(--motion-base) var(--ease-travel);
  }

  .head {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    min-block-size: var(--space-name-bar);
    padding-inline: var(--space-4) var(--space-2);
  }

  h2 {
    flex: 1;
    overflow: hidden;
    font: 600 var(--font-group)/1.2 var(--font-heading);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  button {
    display: grid;
    flex: none;
    place-items: center;
    inline-size: var(--touch-size);
    block-size: var(--touch-size);
    border-radius: var(--corner-control);
  }

  .back {
    margin-inline-start: calc(-1 * var(--space-3));
    rotate: 90deg;
  }

  .content {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-auto-rows: max-content;
    align-content: start;
    gap: var(--space-4);
    overflow: hidden auto;
    padding: var(--space-2) var(--space-4) var(--space-5);
    overscroll-behavior: contain;
  }

  @keyframes open-card {
    from {
      transform: translateY(var(--space-4));
      opacity: 0;
    }
  }

  @media (width < 56.25em) {
    .editing {
      block-size: var(--frame-card-narrow-max-height);
    }
  }

  @media (width < 56.25em) and (pointer: coarse) {
    .typing {
      inset-block-end: var(--space-3);
      block-size: 100%;
      max-block-size: calc(
        100% - var(--space-6) - env(safe-area-inset-bottom)
      );
    }
  }

  @media (width >= 56.25em) {
    .panel {
      inset-block: var(--space-5) auto;
      inset-inline: var(--space-5) auto;
      inline-size: var(--panel-width);
      max-block-size: calc(100% - var(--space-10));
      translate: none;
    }
  }

  /* our tab bar reaches below this card until 73em. */
  @media (56.25em <= width < 73em) {
    .panel {
      max-block-size: calc(
        100% - var(--space-10) - var(--space-3) -
          var(--space-tab-bar-height)
      );
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .panel {
      animation: none;
    }
  }
</style>
