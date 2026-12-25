<script lang="ts">
  import glyphs from "./glyphs.json";

  let { name }: { name: keyof typeof glyphs } = $props();
</script>

<svg
  aria-hidden="true"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentcolor"
  stroke-width="1.5"
>
  {#each glyphs[name] as { tag, attrs } (attrs)}
    <svelte:element
      this={tag}
      xmlns="http://www.w3.org/2000/svg"
      {...attrs}
    />
  {/each}
</svg>

<style>
  svg {
    flex: none;
    inline-size: var(--glyph-size);
    block-size: var(--glyph-size);
  }
</style>
