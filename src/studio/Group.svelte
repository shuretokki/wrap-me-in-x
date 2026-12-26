<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    label: string;
    /** Whether to show this group. */
    active: boolean;
    children: Snippet;
  }

  let { label, active, children }: Props = $props();
</script>

<section class="group" hidden={!active} aria-label={label}>
  {@render children()}
</section>

<style>
  .group:not([hidden]) {
    display: grid;
    gap: var(--space-4);
    min-inline-size: 0;
    animation: enter-section var(--motion-quick) var(--ease-settle);
  }

  @keyframes enter-section {
    from {
      transform: translateX(var(--space-3));
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .group:not([hidden]) {
      animation: none;
    }
  }
</style>
