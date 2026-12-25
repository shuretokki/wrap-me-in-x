<script lang="ts">
  import { getAvatarEffect } from "#lib/components/effect.ts";
  import { inkThreshold } from "#lib/ink/patterns.ts";
  import { measureLuminanceRange } from "#lib/ink/range.ts";

  let { src }: { src: string } = $props();

  const address = $derived(src);
  const avatar = getAvatarEffect();
  const pattern = $derived(avatar().pattern);
  const SIZE_PX = 40;

  function stamp(el: HTMLCanvasElement) {
    const ctx = el.getContext("2d", { willReadFrequently: true });
    if (ctx === null) {
      return undefined;
    }
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    const root = document.documentElement;
    let draw: ((ink: typeof pattern) => void) | undefined;
    const repaint = () => {
      const ink = pattern;
      draw?.(ink);
    };

    $effect(() => {
      const url = address;
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        const side = Math.min(w, h);
        ctx.clearRect(0, 0, SIZE_PX, SIZE_PX);
        ctx.drawImage(
          img,
          (w - side) / 2,
          (h - side) / 2,
          side,
          side,
          0,
          0,
          SIZE_PX,
          SIZE_PX,
        );
        const { data } = ctx.getImageData(0, 0, SIZE_PX, SIZE_PX);
        draw = stampPixels(ctx, data);
        repaint();
      };
      img.src = url;
      return () => {
        img.onload = null;
      };
    });

    function stampPixels(
      ctx: CanvasRenderingContext2D,
      bytes: Uint8ClampedArray,
    ) {
      const [low, high, power] = measureLuminanceRange(bytes);
      let painted = "";
      return (ink: typeof pattern) => {
        const css = getComputedStyle(el);
        const theme = root.dataset["theme"];
        const dark =
          theme === "dark" || (theme === undefined && scheme.matches);
        const fg = css.color;
        const bg = css.backgroundColor;
        const key = `${ink}:${dark}:${fg}:${bg}`;
        if (key === painted) return;
        painted = key;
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
            const lit = tone > inkThreshold(ink, x, y);
            ctx.fillStyle = lit === dark ? fg : bg;
            ctx.fillRect(x, y, 1, 1);
          }
        }
      };
    }
    $effect(repaint);
    const theme = new MutationObserver(repaint);
    theme.observe(root, { attributeFilter: ["data-theme"] });
    scheme.addEventListener("change", repaint);
    return () => {
      theme.disconnect();
      scheme.removeEventListener("change", repaint);
    };
  }
</script>

{#if avatar().effect === "shader" && avatar().shows === "shader"}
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
    clip-path: var(--shape);
    object-fit: cover;
    image-rendering: pixelated;
  }
</style>
