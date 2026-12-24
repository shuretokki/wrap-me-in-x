<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    label: string;
    /** Whether a phone shows this group now. */
    active: boolean;
    children: Snippet;
  }

  let { label, active, children }: Props = $props();
</script>

<section class={["group", { active }]} aria-label={label}>
  <h2>{label}</h2>
  {@render children()}
</section>

<style>
  .group {
    display: grid;
    gap: var(--space-4);
    min-inline-size: 0;
  }

  h2 {
    font: 600 var(--font-group)/1.2 var(--font-heading);
  }

  /* a marker shows which group holds keyboard focus. */
  .group:focus-within h2 {
    color: var(--color-accent);
  }

  @media (width >= 56.25em) {
    .group {
      border-block-start: var(--line-width) solid var(--color-line);
      padding-block-start: var(--space-5);
    }

    .group:first-child {
      border-block-start: 0;
      padding-block-start: 0;
    }
  }

  @media (width < 56.25em) {
    .group:not(.active),
    h2 {
      display: none;
    }
  }
</style>
