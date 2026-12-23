<script lang="ts">
  import { calm } from "../src/lib/motion";

  let { pace, curve }: { pace: string; curve: string } = $props();
  let mark: HTMLElement;

  let duration = $state("");
  let easing = $state("");
  const milliseconds = $derived(
    Number.parseFloat(duration) *
      (duration.endsWith("ms") ? 1 : 1000),
  );

  $effect(() => {
    const css = getComputedStyle(document.documentElement);
    duration = css.getPropertyValue(pace).trim();
    easing = curve.startsWith("--")
      ? css.getPropertyValue(curve).trim()
      : curve;
  });

  function replay() {
    for (const run of mark.getAnimations()) run.cancel();
    mark.animate(
      [
        { transform: "translateX(0)", opacity: 0.2 },
        { transform: "translateX(100%)", opacity: 1 },
      ],
      {
        duration: milliseconds,
        easing,
      },
    );
  }

  $effect(() => {
    if ($calm) {
      for (const run of mark.getAnimations()) run.cancel();
    }
  });
</script>

<div class="component-page">
  <p><code>{pace}</code> · {milliseconds} ms</p>
  <p>
    <code>{curve}</code>{curve === easing ? "" : ` · ${easing}`}
  </p>
  <span class="mark notched" bind:this={mark} aria-hidden="true">
  </span>
  <button
    class="notched"
    type="button"
    onclick={replay}
    disabled={$calm}>Replay</button
  >
</div>

<style>
  .mark {
    inline-size: var(--space-10);
    block-size: var(--space-10);
    background: var(--color-lapis);
  }
</style>
