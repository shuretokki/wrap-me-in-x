<script lang="ts">
  import briefcase from "pixelarticons/svg/briefcase.svg?raw";
  import calendar from "pixelarticons/svg/calendar.svg?raw";
  import check from "pixelarticons/svg/check.svg?raw";
  import chevron from "pixelarticons/svg/chevron-down.svg?raw";
  import swatch from "pixelarticons/svg/colors-swatch.svg?raw";
  import eye from "pixelarticons/svg/eye.svg?raw";
  import file from "pixelarticons/svg/file.svg?raw";
  import image from "pixelarticons/svg/image.svg?raw";
  import link from "pixelarticons/svg/link.svg?raw";
  import mail from "pixelarticons/svg/mail.svg?raw";
  import moon from "pixelarticons/svg/moon.svg?raw";
  import pencil from "pixelarticons/svg/pencil.svg?raw";
  import plug from "pixelarticons/svg/plug.svg?raw";
  import plus from "pixelarticons/svg/plus.svg?raw";
  import redo from "pixelarticons/svg/redo.svg?raw";
  import phone from "pixelarticons/svg/smartphone.svg?raw";
  import trash from "pixelarticons/svg/trash.svg?raw";
  import undo from "pixelarticons/svg/undo.svg?raw";
  import user from "pixelarticons/svg/user.svg?raw";
  import whatsapp from "pixelarticons/svg/whatsapp.svg?raw";
  import adjust from "pixelarticons/svg/zoom-in.svg?raw";

  const glyphs = {
    briefcase,
    calendar,
    check,
    chevron,
    mail,
    whatsapp,
    swatch,
    eye,
    file,
    image,
    link,
    moon,
    pencil,
    plug,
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
    inline-size: var(--glyph-size);
    block-size: var(--glyph-size);
    fill: currentcolor;
  }
</style>
