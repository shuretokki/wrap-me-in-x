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
    font: 600 var(--font-action)/1.2 var(--font-heading);
  }

  @media (width < 56.25em) {
    .group:not(.active),
    h2 {
      display: none;
    }
  }
</style>
