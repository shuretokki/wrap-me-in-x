<script lang="ts">
  import { getPictureEffect } from "../../lib/components/effect";
  import { measureLuminanceRange } from "../../lib/ink/range";

  let { src }: { src: string } = $props();

  const effect = getPictureEffect();
  const SIZE_PX = 40;
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  function stamp(el: HTMLCanvasElement) {
    const ctx = el.getContext("2d", { willReadFrequently: true });
    if (ctx === null) {
      return undefined;
    }
    const img = new Image();
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    const root = document.documentElement;
    let draw: (() => void) | undefined;
    const repaint = () => draw?.();

    img.onload = () => {
      ctx.drawImage(img, 0, 0, SIZE_PX, SIZE_PX);
      const { data: bytes } = ctx.getImageData(0, 0, SIZE_PX, SIZE_PX);
      const [low, high, power] = measureLuminanceRange(bytes);
      draw = () => {
        const css = getComputedStyle(el);
        const theme = root.dataset["theme"];
        const dark =
          theme === "dark" || (theme === undefined && scheme.matches);
        for (let y = 0; y < SIZE_PX; y++) {
          for (let x = 0; x < SIZE_PX; x++) {
            const i = (y * SIZE_PX + x) * 4;
            const luma =
              ((bytes[i] ?? 0) * 0.3 +
                (bytes[i + 1] ?? 0) * 0.59 +
                (bytes[i + 2] ?? 0) * 0.11) /
              255;
            const tone =
              Math.max(0, Math.min(1, (luma - low) / (high - low))) **
              power;
            const lit =
              tone > ((bayer[(y % 4) * 4 + (x % 4)] ?? 0) + 0.5) / 16;
            ctx.fillStyle =
              lit === dark ? css.color : css.backgroundColor;
            ctx.fillRect(x, y, 1, 1);
          }
        }
      };
      repaint();
    };
    img.src = src;
    const theme = new MutationObserver(repaint);
    theme.observe(root, { attributeFilter: ["data-theme"] });
    scheme.addEventListener("change", repaint);
    return () => {
      img.onload = null;
      theme.disconnect();
      scheme.removeEventListener("change", repaint);
    };
  }
</script>

{#if effect().effect === "shader" && effect().shows === "shader"}
  <canvas
    width={SIZE_PX}
    height={SIZE_PX}
    aria-hidden="true"
    {@attach stamp}
  ></canvas>
{:else}
  <img {src} alt="" width={SIZE_PX} height={SIZE_PX} />
{/if}

<style>
  canvas,
  img {
    display: block;
    inline-size: var(--mini-avatar-size);
    block-size: var(--mini-avatar-size);
    color: var(--color-picture);
    background: var(--color-page);
    clip-path: var(--notch);
    object-fit: cover;
    image-rendering: pixelated;
  }
</style>
