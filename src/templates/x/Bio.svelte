<script lang="ts">
  let { text }: { text: string } = $props();
  let open = $state(false);
  let long = $state(false);

  function watchLength(el: HTMLElement) {
    const watch = new ResizeObserver(() => {
      if (!open) {
        long = el.scrollHeight > el.clientHeight;
      }
    });
    watch.observe(el);
    return () => watch.disconnect();
  }
</script>

{#key text}
  <p class={["bio", { open }]} {@attach watchLength}>{text}</p>
{/key}
{#if long}
  <button
    type="button"
    aria-expanded={open}
    onclick={() => {
      open = !open;
    }}>{open ? "Show less" : "Show more"}</button
  >
{/if}

<style>
  .bio {
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 4;
    line-clamp: 4;
    overflow-wrap: anywhere;
    text-wrap: pretty;
  }

  .open {
    display: block;
  }

  button {
    min-block-size: var(--touch-size);
    color: var(--color-accent);
  }
</style>
