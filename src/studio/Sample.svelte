<script lang="ts">
  /** Small picture of one option, drawn with styles alone. */
  let { kind, id = "" }: { kind: string; id?: string } = $props();
</script>

<i class={`${kind} ${id}`} aria-hidden="true">
  {#if kind === "font"}Aa{/if}
  {#if kind === "layout"}
    <b></b><b></b><b></b>
  {:else if kind === "bar"}
    <b></b>{#if id === "name"}<b></b>{/if}
  {/if}
</i>

<style>
  i {
    --dot: var(--space-1);

    display: block;
    inline-size: 100%;
    block-size: 100%;
    font-style: normal;
  }

  .none {
    background: linear-gradient(
      to top right,
      transparent 48%,
      currentcolor 48% 52%,
      transparent 52%
    );
  }

  .pattern.squares {
    background: repeating-conic-gradient(
        currentcolor 0 25%,
        transparent 0 50%
      )
      0 0 / calc(2 * var(--dot)) calc(2 * var(--dot));
  }

  .pattern.dots {
    background: radial-gradient(currentcolor 40%, transparent 45%) 0 0 /
      calc(2 * var(--dot)) calc(2 * var(--dot));
  }

  .pattern.lines {
    background: repeating-linear-gradient(
      135deg,
      currentcolor 0 var(--line-width),
      transparent 0 calc(3 * var(--line-width))
    );
  }

  .pattern.grain {
    background:
      radial-gradient(currentcolor 30%, transparent 35%) 0 0 /
        var(--space-1) var(--space-2),
      radial-gradient(currentcolor 30%, transparent 35%)
        var(--line-width) var(--space-1) / var(--space-2) var(--space-3),
      radial-gradient(currentcolor 30%, transparent 35%) var(--space-1)
        0 / var(--space-3) var(--space-1);
  }

  /* these samples come from our real shaders. Drawing them live froze
     firefox for two seconds. */
  .scene:not(.none) {
    background: currentcolor;
    mask-position: center;
    mask-size: cover;
    image-rendering: pixelated;
  }

  .scene.noise {
    mask-image: url("./samples/noise.webp");
  }

  .scene.warp {
    mask-image: url("./samples/warp.webp");
  }

  .scene.dots {
    mask-image: url("./samples/dots.webp");
  }

  .scene.waves {
    mask-image: url("./samples/waves.webp");
  }

  .scene.ripple {
    mask-image: url("./samples/ripple.webp");
  }

  .scene.swirl {
    mask-image: url("./samples/swirl.webp");
  }

  .shape,
  .color {
    place-self: center;
    inline-size: 70%;
    block-size: 60%;
    background: currentcolor;
  }

  .notched {
    clip-path: var(--notch);
  }

  .round {
    border-radius: var(--corner);
  }

  .color.accent {
    background: var(--color-accent);
  }

  .color.light {
    background: transparent;
    outline: var(--line-width) solid currentcolor;
  }

  .palette {
    inline-size: var(--preview-swatch-size);
    block-size: var(--preview-swatch-size);
    border-radius: var(--corner-control);
    background: linear-gradient(
      135deg,
      var(--swatch-page) 50%,
      var(--swatch-ink) 0
    );
    box-shadow: var(--shadow-swatch);
  }

  .layout,
  .bar {
    display: grid;
    align-content: center;
    gap: var(--space-1);
    padding-inline: var(--space-3);
  }

  .layout b,
  .bar b {
    inline-size: 40%;
    block-size: var(--space-1);
    background: currentcolor;
  }

  .layout.centered b {
    margin-inline: auto;
  }

  .bar.tabs b {
    inline-size: 100%;
  }

  .bar.name b:first-child {
    block-size: var(--space-2);
  }

  .font {
    display: grid;
    place-items: center;
    font-size: var(--text-heading);
  }

  .pixelify {
    font-family: "Pixelify Sans Variable", sans-serif;
  }

  .jersey-10 {
    font-family: "Jersey 10", sans-serif;
  }

  .geist-pixel {
    font-family: "Geist Pixel Variable", sans-serif;
  }

  .bitcount {
    font-family: "Bitcount Prop Single Variable", sans-serif;
  }

  .hanken {
    font-family: "Hanken Grotesk Variable", sans-serif;
  }

  .atkinson {
    font-family: "Atkinson Hyperlegible Next Variable", sans-serif;
  }

  .inter {
    font-family: "Inter Variable", sans-serif;
  }

  .space-grotesk {
    font-family: "Space Grotesk Variable", sans-serif;
  }

  .bricolage {
    font-family: "Bricolage Grotesque Variable", sans-serif;
  }

  .newsreader {
    font-family: "Newsreader Variable", serif;
  }

  .instrument-serif {
    font-family: "Instrument Serif", serif;
  }

  .jetbrains-mono {
    font-family: "JetBrains Mono Variable", monospace;
  }

  .vt323 {
    font-family: "VT323", monospace;
  }

  .silkscreen {
    font-family: Silkscreen, sans-serif;
  }
</style>
