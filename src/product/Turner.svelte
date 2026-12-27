<script lang="ts">
  import Icon from "#templates/x/Icon.svelte";

  interface Props {
    drifts: boolean;
    onturn: (pages: number) => void;
    ondrift: (on: boolean) => void;
  }

  let { drifts, onturn, ondrift }: Props = $props();
</script>

<div role="group" aria-label="Pages">
  <button
    type="button"
    aria-label="Previous page"
    onclick={() => onturn(1)}
  >
    <span class="latch"><Icon name="left" set="hugeicons" /></span>
  </button>
  <button
    type="button"
    aria-label={drifts ? "Stop turning" : "Keep turning"}
    onclick={() => ondrift(!drifts)}
  >
    <span class="latch"
      ><Icon name={drifts ? "pause" : "play"} set="hugeicons" /></span
    >
  </button>
  <button
    type="button"
    aria-label="Next page"
    onclick={() => onturn(-1)}
  >
    <span class="latch"><Icon name="right" set="hugeicons" /></span>
  </button>
</div>

<style>
  div {
    display: flex;
  }

  button {
    inline-size: var(--touch-size);
    block-size: var(--touch-size);
  }
</style>
