<script lang="ts">
  import { calm } from "../../lib/motion";
  import MiniAvatar from "./MiniAvatar.svelte";
  import Settings from "./Settings.svelte";

  interface Props {
    name: string;
    avatar: string;
    count: string;
    covered: boolean;
  }

  let { name, avatar, count, covered }: Props = $props();

  function goToTop() {
    window.scrollTo({ top: 0, behavior: $calm ? "instant" : "smooth" });
  }
</script>

<div class="bar" inert={covered}>
  <button class="notched" type="button" aria-label="Back to top" onclick={goToTop}>
    <MiniAvatar src={avatar} />
  </button>
  <div class="who">
    <p class="name">{name}</p>
    <p class="count" aria-live="polite">{count}</p>
  </div>
</div>
<div class="menu">
  <Settings />
</div>

<style>
  .bar,
  .menu {
    position: sticky;
    inset-block-start: 0;
    display: flex;
    align-items: center;
    block-size: var(--space-name-bar);
    margin-block-end: calc(-1 * var(--space-name-bar));
  }

  .bar {
    z-index: 1;
    gap: var(--space-3);
    padding-inline: var(--space-3) calc(var(--space-10) + var(--space-4));
    background: var(--color-page);
  }

  .menu {
    z-index: 3;
    justify-content: flex-end;
    padding-inline: var(--space-2);
    pointer-events: none;
  }

  .menu > :global(*) {
    pointer-events: auto;
  }

  button {
    position: relative;
    display: grid;
    flex: none;
    place-items: center;
    inline-size: var(--touch-size);
    block-size: var(--touch-size);
  }

  .who {
    min-inline-size: 0;
  }

  .name {
    overflow: hidden;
    font: 600 var(--font-name-bar)/1.1 var(--font-pixel);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .count {
    color: var(--color-soft);
    line-height: 1;
  }
</style>
