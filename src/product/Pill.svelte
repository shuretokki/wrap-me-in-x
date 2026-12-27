<script lang="ts">
  import Icon from "#templates/x/Icon.svelte";

  interface Props {
    href: string;
    text: string;
    /** Adds an arrow and room for a page's main action. */
    large?: boolean;
  }

  let { href, text, large = false }: Props = $props();
</script>

<a {href} rel="external" class={{ large }}>
  {text}
  {#if large}
    <span aria-hidden="true"><Icon name="right" set="hugeicons" /></span
    >
  {/if}
</a>

<style>
  a {
    display: flex;
    position: relative;
    isolation: isolate;
    align-items: center;
    inline-size: max-content;
    min-block-size: var(--touch-size);
    border-radius: var(--corner);
    padding-inline: var(--space-4);
    color: var(--color-page);
    font: 600 var(--font-note)/1 var(--font-button);
    text-decoration: none;
    transition: scale var(--motion-press);
  }

  /* a slim capsule still answers a finger above and below it. */
  a::before {
    position: absolute;
    z-index: -1;
    inset: var(--space-1) 0;
    border-radius: var(--corner);
    background: var(--color-ink);
    content: "";
  }

  .large::before {
    inset: 0;
  }

  a:active {
    scale: 0.97;
  }

  .large {
    justify-content: space-between;
    gap: var(--space-5);
    min-block-size: var(--start-height);
    padding-inline: var(--space-6) var(--space-3);
    font-size: var(--font-lead);
  }

  span {
    display: grid;
    place-items: center;
    inline-size: var(--start-arrow);
    block-size: var(--start-arrow);
    border-radius: var(--corner);
    background: var(--color-page);
    color: var(--color-ink);
    transition: translate var(--motion-press);
  }

  @media (hover: hover) and (pointer: fine) {
    a:hover span {
      translate: var(--space-1) 0;
    }
  }
</style>
