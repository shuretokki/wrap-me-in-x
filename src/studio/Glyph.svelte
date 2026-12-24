<script lang="ts">
  import down from "pixelarticons/svg/arrow-down.svg?raw";
  import up from "pixelarticons/svg/arrow-up.svg?raw";
  import briefcase from "pixelarticons/svg/briefcase.svg?raw";
  import check from "pixelarticons/svg/check.svg?raw";
  import swatch from "pixelarticons/svg/colors-swatch.svg?raw";
  import eye from "pixelarticons/svg/eye.svg?raw";
  import image from "pixelarticons/svg/image.svg?raw";
  import moon from "pixelarticons/svg/moon.svg?raw";
  import plus from "pixelarticons/svg/plus.svg?raw";
  import redo from "pixelarticons/svg/redo.svg?raw";
  import phone from "pixelarticons/svg/smartphone.svg?raw";
  import trash from "pixelarticons/svg/trash.svg?raw";
  import undo from "pixelarticons/svg/undo.svg?raw";
  import user from "pixelarticons/svg/user.svg?raw";
  import adjust from "pixelarticons/svg/zoom-in.svg?raw";

  const glyphs = {
    down,
    up,
    briefcase,
    check,
    swatch,
    eye,
    image,
    moon,
    plus,
    redo,
    phone,
    trash,
    undo,
    user,
    adjust,
  };
  let { name }: { name: keyof typeof glyphs } = $props();
  const paths = $derived(
    Array.from(
      glyphs[name].matchAll(/<path\s+d="([^"]+)"/g),
      ([, d]) => d,
    ),
  );
</script>

<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24">
  {#each paths as d (d)}
    <path {d} />
  {/each}
</svg>

<style>
  svg {
    flex: none;
    fill: currentcolor;
  }
</style>
