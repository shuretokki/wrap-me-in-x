<script lang="ts">
  let { target }: { target: () => Element | undefined } = $props();
  let frame = $state({ x: 0, y: 0, width: 0, height: 0 });

  /** Follow what a visitor can see of an element. */
  function track() {
    const element = target();
    if (element?.isConnected !== true) {
      frame = { x: 0, y: 0, width: 0, height: 0 };
      return;
    }
    const { left, right, top, bottom } =
      element.getBoundingClientRect();
    // tabs stay on top of everything in their panel.
    const inPanel = element.closest('[role="tabpanel"]') !== null;
    const bar = document
      .querySelector('[role="tablist"]')
      ?.parentElement?.getBoundingClientRect().bottom;
    const ceiling = inPanel ? (bar ?? 0) : 0;
    const y = Math.max(top, ceiling);
    const end = Math.min(bottom, window.innerHeight);
    frame = {
      x: left,
      y,
      width: right - left,
      height: Math.max(0, end - y),
    };
  }

  $effect(() => {
    track();
    const watch = new ResizeObserver(track);
    watch.observe(document.body);
    const element = target();
    if (element !== undefined) {
      watch.observe(element);
    }
    // an edit above can push a piece away without resizing it.
    const edits = new MutationObserver(track);
    edits.observe(document.body, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    return () => {
      watch.disconnect();
      edits.disconnect();
    };
  });
</script>

<svelte:window onscroll={track} onresize={track} />

{#if frame.height > 0}
  <div
    aria-hidden="true"
    data-frame
    style:inset={`${frame.y}px auto auto ${frame.x}px`}
    style:inline-size={`${frame.width}px`}
    style:block-size={`${frame.height}px`}
  ></div>
{/if}

<style>
  div {
    position: fixed;
    z-index: 5;
    outline: var(--focus-width) dashed var(--color-accent);
    outline-offset: calc(-1 * var(--focus-width));
    pointer-events: none;
  }
</style>
