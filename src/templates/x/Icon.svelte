<script lang="ts">
  import left from "pixelarticons/svg/arrow-left.svg?raw";
  import right from "pixelarticons/svg/arrow-right.svg?raw";
  import calendar from "pixelarticons/svg/calendar.svg?raw";
  import close from "pixelarticons/svg/close.svg?raw";
  import external from "pixelarticons/svg/external-link.svg?raw";
  import github from "pixelarticons/svg/github.svg?raw";
  import link from "pixelarticons/svg/link.svg?raw";
  import pin from "pixelarticons/svg/map-pin.svg?raw";
  import moon from "pixelarticons/svg/moon.svg?raw";
  import more from "pixelarticons/svg/more-horizontal.svg?raw";
  import pause from "pixelarticons/svg/pause.svg?raw";
  import play from "pixelarticons/svg/play.svg?raw";
  import plus from "pixelarticons/svg/plus.svg?raw";
  import star from "pixelarticons/svg/star.svg?raw";
  import sun from "pixelarticons/svg/sun.svg?raw";

  const icons = {
    left,
    right,
    calendar,
    close,
    external,
    github,
    link,
    pin,
    moon,
    more,
    pause,
    play,
    plus,
    star,
    sun,
  };
  let { name }: { name: keyof typeof icons } = $props();
  const paths = $derived(
    Array.from(
      icons[name].matchAll(/<path\s+d="([^"]+)"/g),
      ([, d]) => d,
    ),
  );
</script>

<svg
  aria-hidden="true"
  width="24"
  height="24"
  viewBox="0 0 24 24"
>
  {#each paths as d (d)}
    <path {d} />
  {/each}
</svg>

<style>
  svg {
    display: block;
    flex: none;
    inline-size: var(--icon-size);
    block-size: var(--icon-size);
    fill: currentcolor;
  }
</style>
