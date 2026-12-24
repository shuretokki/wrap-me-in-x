<script lang="ts" module>
  import left from "pixelarticons/svg/arrow-left.svg?raw";
  import right from "pixelarticons/svg/arrow-right.svg?raw";
  import calendar from "pixelarticons/svg/calendar.svg?raw";
  import close from "pixelarticons/svg/close.svg?raw";
  import download from "pixelarticons/svg/download.svg?raw";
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
  import bluesky from "pixelarticons/svg/bluesky.svg?raw";
  import discord from "pixelarticons/svg/discord.svg?raw";
  import facebook from "pixelarticons/svg/facebook.svg?raw";
  import instagram from "pixelarticons/svg/instagram.svg?raw";
  import linkedin from "pixelarticons/svg/linkedin.svg?raw";
  import mail from "pixelarticons/svg/mail.svg?raw";
  import telegram from "pixelarticons/svg/telegram.svg?raw";
  import tiktok from "pixelarticons/svg/tiktok.svg?raw";
  import whatsapp from "pixelarticons/svg/whatsapp.svg?raw";
  import youtube from "pixelarticons/svg/youtube.svg?raw";

  const icons = {
    bluesky,
    discord,
    facebook,
    instagram,
    linkedin,
    mail,
    telegram,
    tiktok,
    whatsapp,
    youtube,
    left,
    right,
    calendar,
    close,
    download,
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

  /** Every icon by its name. */
  export type IconName = keyof typeof icons;

  /**
   * Find an icon that fits a site.
   *
   * @param site - Name of a site, such as "Instagram".
   * @returns Its own icon, or one for any link that leads away.
   */
  export function siteIcon(site: string): IconName {
    const name = site.toLowerCase();
    return isIcon(name) ? name : "external";
  }

  const isIcon = (name: string): name is IconName =>
    Object.hasOwn(icons, name);
</script>

<script lang="ts">
  let { name }: { name: IconName } = $props();
  const paths = $derived(
    Array.from(
      icons[name].matchAll(/<path\s+d="([^"]+)"/g),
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
    display: block;
    flex: none;
    inline-size: var(--icon-size);
    block-size: var(--icon-size);
    fill: currentcolor;
  }
</style>
