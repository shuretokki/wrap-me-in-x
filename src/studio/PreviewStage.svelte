<script lang="ts">
  import type { Snippet } from "svelte";
  import type { ToPreview } from "./messages";

  let {
    src,
    narrow,
    editing,
    card,
    element = $bindable(),
    frame = $bindable(),
    onload,
    children,
  }: {
    src: string;
    narrow: boolean;
    editing: boolean;
    card: HTMLElement | undefined;
    element: HTMLElement | undefined;
    frame: HTMLIFrameElement | undefined;
    onload: () => void;
    children: Snippet;
  } = $props();

  const wide = matchMedia("(width >= 56.25em)");

  /** Send room before a mark or when settings change size. */
  export function syncRoom() {
    if (element === undefined) {
      return;
    }
    const tabs = element.querySelector<HTMLElement>(".tabs");
    const cover = wide.matches ? tabs : (card ?? tabs);
    let bottom = 0;
    if (editing && cover !== null) {
      // offsetTop excludes card motion and safe-area translation.
      const [, y = "0"] = getComputedStyle(cover).translate.split(" ");
      bottom = Math.max(
        0,
        Math.ceil(
          element.clientHeight - cover.offsetTop - Number.parseFloat(y),
        ),
      );
    }
    const msg: ToPreview = { type: "room", bottom };
    frame?.contentWindow?.postMessage(msg, location.origin);
  }

  $effect(() => {
    if (element === undefined) {
      return;
    }
    syncRoom();
    const watch = new ResizeObserver(syncRoom);
    watch.observe(element);
    const tabs = element.querySelector(".tabs");
    if (tabs !== null) {
      watch.observe(tabs);
    }
    if (card) {
      watch.observe(card);
    }
    wide.addEventListener("change", syncRoom);
    return () => {
      watch.disconnect();
      wide.removeEventListener("change", syncRoom);
    };
  });
</script>

<div class={["stage", { narrow, editing }]} bind:this={element}>
  <iframe bind:this={frame} {src} title="Your page" {onload}></iframe>
  {@render children()}
</div>

<style>
  .stage {
    position: relative;
    display: grid;
    grid-template-rows: minmax(0, 1fr);
    justify-items: center;
    background: var(--color-raised);
  }

  iframe {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    border: 0;
    background: var(--color-page);
  }

  .narrow iframe {
    max-inline-size: var(--phone-width);
  }

  @media (width >= 56.25em) {
    .narrow.editing {
      grid-template-columns:
        clamp(
          (100% - var(--phone-width)) / 2,
          var(--preview-clearance),
          100% - var(--phone-width)
        )
        minmax(0, 1fr);
    }

    .narrow.editing iframe {
      grid-column: 2;
      justify-self: start;
    }
  }

  @media (width < 56.25em) and (pointer: coarse) {
    .stage:has(:global(.typing)) :global(.tabs) {
      visibility: hidden;
    }
  }
</style>
