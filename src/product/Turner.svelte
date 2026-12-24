<script lang="ts">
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
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M14.5 5.5 8 12l6.5 6.5" />
    </svg>
  </button>
  <button
    type="button"
    aria-label={drifts ? "Stop turning" : "Keep turning"}
    onclick={() => ondrift(!drifts)}
  >
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={drifts ? "M9 6v12M15 6v12" : "M8.5 6v12l9-6z"} />
    </svg>
  </button>
  <button
    type="button"
    aria-label="Next page"
    onclick={() => onturn(-1)}
  >
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9.5 5.5 16 12l-6.5 6.5" />
    </svg>
  </button>
</div>

<style>
  div {
    display: flex;
  }

  button {
    display: grid;
    place-items: center;
    inline-size: var(--touch-size);
    block-size: var(--touch-size);
    padding: 0;
    border-radius: var(--round);
  }

  svg {
    inline-size: var(--space-5);
    fill: none;
    stroke: currentcolor;
    stroke-width: 1.75;
    stroke-linejoin: round;
    stroke-linecap: round;
  }

  @media (hover: hover) {
    button:hover {
      background: var(--color-ink);
      color: var(--color-on-ink);
    }
  }
</style>
