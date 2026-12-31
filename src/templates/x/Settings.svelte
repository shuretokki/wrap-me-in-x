<script lang="ts">
  import { flushSync } from "svelte";
  import { writePreference } from "#boundary/preferences.ts";
  import { calm, toggleMovement } from "#lib/motion.ts";
  import Icon from "./Icon.svelte";

  let { privacy }: { privacy?: string | undefined } = $props();
  let ready = $state(false);
  let dark = $state(false);

  $effect(() => {
    const system = matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      const theme = document.documentElement.dataset["theme"];
      dark =
        theme === "dark" || (theme === undefined && system.matches);
    };
    sync();
    ready = true;
    system.addEventListener("change", sync);
    // our studio changes this theme from outside.
    const watch = new MutationObserver(sync);
    watch.observe(document.documentElement, {
      attributeFilter: ["data-theme"],
    });
    return () => {
      system.removeEventListener("change", sync);
      watch.disconnect();
    };
  });

  function flip() {
    dark = !dark;
    const theme = dark ? "dark" : "light";
    document.documentElement.dataset["theme"] = theme;
    writePreference("theme", theme);
  }

  function toggleTheme() {
    // chromium crashes on a view transition inside a frame.
    const framed = window.parent !== window;
    if (
      $calm ||
      framed ||
      typeof document.startViewTransition !== "function"
    ) {
      flip();
      return;
    }

    const run = document.startViewTransition(() => {
      flip();
      flushSync();
    });
    void run.ready.catch(() => {});
    void run.finished.catch(() => {});
  }
</script>

<button
  class="trigger shaped"
  type="button"
  aria-label="Settings"
  disabled={!ready}
  popovertarget="profile-settings"
>
  <span class="latch">
    <span class="shut"><Icon name="more" /></span>
    <span class="shown"><Icon name="close" /></span>
  </span>
</button>
<div
  class={["panel", { calm: $calm }]}
  id="profile-settings"
  popover="auto"
>
  <div class="sheet">
    <button type="button" onclick={toggleTheme}>
      <span class="label">
        <Icon name={dark ? "sun" : "moon"} />
        {dark ? "Light Mode" : "Dark Mode"}
      </span>
    </button>
    <button type="button" onclick={toggleMovement}>
      {#key $calm}
        <span class="label">
          <Icon name={$calm ? "play" : "pause"} />
          {$calm ? "Enable Motion" : "Disable Motion"}
        </span>
      {/key}
    </button>
    {#if privacy !== undefined}
      <a href={privacy} rel="external">
        <span class="label"><Icon name="external" /> Privacy</span>
      </a>
    {/if}
  </div>
</div>

<style>
  .trigger {
    position: relative;
    background: var(--color-page);
    display: grid;
    place-items: center;
    inline-size: var(--touch-size);
    block-size: var(--touch-size);
  }

  .panel {
    inset: auto;
    position-area: block-end span-inline-start;
    position-try-fallbacks: flip-block;
    margin: 0;
    padding: 0;
    border: var(--line-width) solid var(--color-line);
    background: var(--color-line);
    clip-path: var(--shape-large);
    color: var(--color-ink);
    opacity: 0;
    transform-origin: 100% 0;
    /* stylelint-disable-next-line plugin/no-low-performance-animation-properties -- display switches once after exit per https://developer.mozilla.org/en-US/docs/Web/CSS/transition-behavior */
    transition-property: opacity, transform, display, overlay;
    transition-duration: var(--motion-quick);
    transition-timing-function: var(--ease-settle);
    transition-behavior: allow-discrete;
  }

  .panel:popover-open {
    opacity: 1;
    transition-duration: var(--motion-base);
  }

  .sheet {
    background: var(--color-page);
    clip-path: var(--shape-large);
  }

  .panel :is(button, a) {
    display: flex;
    align-items: center;
    overflow: hidden;
    inline-size: 100%;
    min-block-size: var(--touch-size);
    padding-inline: var(--space-3);
  }

  .panel a {
    color: inherit;
    text-decoration: none;
  }

  .label {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .panel:not(.calm) .label {
    transition:
      opacity var(--motion-base) var(--ease-settle),
      transform var(--motion-base) var(--ease-settle);
  }

  @starting-style {
    .panel:popover-open {
      opacity: 0;
    }

    .panel:not(.calm) .label {
      opacity: 0.4;
    }
  }

  .panel:not(.calm, :popover-open) {
    transform: scale(0.9);
  }

  .panel:not(.calm) button + button .label {
    transition-delay: 40ms;
  }

  @starting-style {
    .panel:popover-open:not(.calm) {
      transform: scale(0.9);
    }

    .panel:not(.calm) .label {
      transform: translateY(60%);
    }
  }

  @media (hover: hover) and (pointer: fine) {
    :is(button, a):hover {
      color: var(--color-accent);
    }
  }
</style>
