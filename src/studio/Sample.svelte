<script lang="ts">
  /** Small picture of one option, drawn with styles alone. */
  let { kind, id }: { kind: string; id: string } = $props();
</script>

<i class={`${kind} ${id}`} aria-hidden="true">
  {#if kind === "font"}Aa{/if}
  {#if kind === "layout"}<b></b><b></b><b></b>{/if}
</i>

<style>
  i {
    --dot: var(--space-1);

    display: block;
    inline-size: 100%;
    block-size: 100%;
    font-style: normal;
  }

  .none,
  .original {
    background: linear-gradient(
      to top right,
      transparent 48%,
      currentcolor 48% 52%,
      transparent 52%
    );
  }

  .original {
    background: linear-gradient(currentcolor, transparent);
  }

  .all {
    background:
      linear-gradient(currentcolor, currentcolor) 20% 50% / 30% 50%
        no-repeat,
      linear-gradient(currentcolor, currentcolor) 80% 50% / 30% 50%
        no-repeat;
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
    clip-path: inset(0 round var(--touch-size));
  }

  .color.accent {
    background: var(--color-accent);
  }

  .color.light {
    background: transparent;
    outline: var(--line-width) solid currentcolor;
  }

  .layout {
    display: grid;
    align-content: center;
    gap: var(--space-1);
  }

  .layout b {
    inline-size: 40%;
    block-size: var(--space-1);
    background: currentcolor;
  }

  .layout.centered b {
    margin-inline: auto;
  }

  .layout.big b:last-child {
    inline-size: 100%;
    block-size: var(--space-4);
  }

  .font {
    display: grid;
    place-items: center;
    font-size: var(--font-group);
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
</style>
