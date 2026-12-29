<script lang="ts">
  import { scrollToTop } from "#lib/scroll.ts";
  import MiniAvatar from "./MiniAvatar.svelte";
  import Settings from "./Settings.svelte";

  interface Props {
    privacy?: string | undefined;
    name: string;
    avatar: string;
    count: string;
    still: boolean;
    arrived: boolean;
  }

  let { privacy, name, avatar, count, still, arrived }: Props =
    $props();
</script>

<div class="paper">
  {#if still}
    <div class="still" inert={!arrived}>
      <button
        class="shaped"
        type="button"
        aria-label="Back to top"
        onclick={scrollToTop}
      >
        <MiniAvatar src={avatar} />
      </button>
      <div class="who" aria-hidden="true">
        <p class="name">{name}</p>
        <p class="count">{count}</p>
      </div>
    </div>
  {/if}
</div>
<div class="menu">
  <Settings {privacy} />
</div>

<style>
  .paper,
  .menu {
    position: sticky;
    inset-block-start: 0;
    block-size: var(--space-name-bar);
    margin-block-end: calc(-1 * var(--space-name-bar));
  }

  .paper {
    z-index: 1;
    background: var(--color-page);
  }

  .still {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    block-size: 100%;
    padding-inline: var(--space-4)
      calc(var(--space-10) + var(--space-4));
  }

  .still[inert] {
    visibility: hidden;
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
    font: 600 var(--font-name-bar)/1.1 var(--font-heading);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .count {
    color: var(--color-soft);
    line-height: 1;
  }

  .menu {
    z-index: 4;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding-inline: var(--space-2);
    pointer-events: none;
  }

  .menu > :global(*) {
    pointer-events: auto;
  }
</style>
