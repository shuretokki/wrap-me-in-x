<script lang="ts">
  import InkPicture from "../../lib/components/InkPicture.svelte";
  import type { Picture, Work } from "../../lib/content/schema";
  import Icon from "./Icon.svelte";

  interface Props {
    before: Picture;
    after: Picture;
    name: string;
    shows: Work["shows"];
    onopen: () => void;
  }

  const CENTER_PERCENT = 50;
  let { before, after, name, shows, onopen }: Props = $props();
  let frame = $state<HTMLDivElement>();
  let trigger = $state<HTMLButtonElement>();
  let split = $state(CENTER_PERCENT);

  $effect(() => {
    frame?.style.setProperty("--split", `${split}%`);
    frame?.style.setProperty(
      "--ratio",
      `${before.width} / ${before.height}`,
    );
  });

  /**
   * Find a viewer trigger for both pictures.
   *
   * @returns Button that opens this pair in our viewer.
   */
  export function button() {
    return trigger;
  }
</script>

<div
  class={["compare shaped large", { ready: frame !== undefined }]}
  bind:this={frame}
>
  <div class="before"><InkPicture picture={before} {shows} /></div>
  <div class="after"><InkPicture picture={after} {shows} /></div>
  <span class="start">Before</span>
  <span class="end">After</span>
  {#if frame !== undefined}
    <div class="divider" aria-hidden="true"></div>
    <input
      type="range"
      min="0"
      max="100"
      bind:value={split}
      aria-label={`Compare before and after: ${name}`}
      aria-valuetext={`${split}% before`}
    />
    <button
      bind:this={trigger}
      type="button"
      class="open shaped"
      aria-label={`Open ${name}, picture 1`}
      onclick={onopen}
    >
      <Icon name="external" />
    </button>
  {/if}
</div>

<style>
  .compare {
    --split: 50%;
    --ratio: 1;

    position: relative;
    display: grid;
    overflow: hidden;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .ready {
    display: block;
    aspect-ratio: var(--ratio);
  }

  .ready > :is(.before, .after) {
    position: absolute;
    inset: 0;
  }

  .ready > .before {
    clip-path: inset(0 calc(100% - var(--split)) 0 0);
  }

  .ready > .after {
    clip-path: inset(0 0 0 var(--split));
  }

  .start,
  .end {
    position: absolute;
    inset-block-start: var(--space-2);
    padding-inline: var(--space-2);
    background: var(--color-page);
    color: var(--color-ink);
    font-size: var(--font-note);
    pointer-events: none;
  }

  .start {
    inset-inline-start: var(--space-2);
  }

  .end {
    inset-inline-end: var(--space-2);
  }

  .divider {
    position: absolute;
    inset: 0;
    translate: min(var(--split), calc(100% - var(--line-width))) 0;
    border-inline-start: var(--line-width) solid var(--color-page);
    box-shadow: var(--shadow-paper);
    pointer-events: none;
  }

  .divider::after {
    position: absolute;
    inset-block: 0;
    inset-inline-start: calc(-1 * var(--space-2));
    inline-size: var(--space-4);
    block-size: var(--space-6);
    margin-block: auto;
    border: var(--line-width) solid var(--color-ink);
    background: var(--color-page);
    content: "";
  }

  input {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    margin: 0;
    cursor: ew-resize;
    opacity: 0;
    touch-action: pan-y pinch-zoom;
  }

  .open {
    position: absolute;
    inset: auto var(--space-2) var(--space-2) auto;
    display: grid;
    place-items: center;
    inline-size: var(--touch-size);
    block-size: var(--touch-size);
    background: var(--color-page);
    color: var(--color-ink);
  }

  .compare:has(input:focus-visible) .divider::after {
    outline: var(--focus-width) solid var(--color-accent);
  }
</style>
