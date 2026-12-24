<script lang="ts">
  import { calm } from "../../lib/motion";
  import Icon from "./Icon.svelte";

  interface Props {
    /** Whether a picture has opened. */
    shown: boolean;
    several: boolean;
    onclose: () => void;
    onstep: (by: number) => void;
  }

  let { shown, several, onclose, onstep }: Props = $props();
  let closeButton: HTMLButtonElement;

  /** Move focus to our close button without scrolling. */
  export function focus() {
    closeButton.focus({ preventScroll: true });
  }
</script>

<button
  bind:this={closeButton}
  class={["close notched", { shown, calm: $calm }]}
  type="button"
  aria-label="Close"
  onclick={onclose}
>
  <span class="latch"><Icon name="close" /></span>
</button>
<div class={["steps", { shown, calm: $calm }]}>
  {#if several}
    <button
      class="notched"
      type="button"
      aria-label="Previous"
      onclick={() => onstep(-1)}
    >
      <span class="latch"><Icon name="left" /></span>
    </button>
    <button
      class="notched"
      type="button"
      aria-label="Next"
      onclick={() => onstep(1)}
    >
      <span class="latch"><Icon name="right" /></span>
    </button>
  {/if}
</div>

<style>
  button {
    position: relative;
    display: grid;
    place-items: center;
    inline-size: var(--touch-size);
    block-size: var(--touch-size);
    background: var(--color-page);
  }

  .steps,
  .close {
    position: absolute;
    inset-block-start: var(--space-4);
    opacity: 0;
    pointer-events: auto;
    transition: opacity var(--motion-quick) var(--ease-settle);
  }

  .shown {
    opacity: 1;
    transition-delay: calc(var(--motion-grow) / 2);
    transition-duration: var(--motion-base);
  }

  .calm {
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
</style>
