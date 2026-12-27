<script lang="ts">
  let {
    state,
    text,
  }: {
    state: "live" | "offline" | "problem";
    text: string;
  } = $props();
</script>

<span data-state={state}>
  <span class="dot" aria-hidden="true"></span>
  {text}
</span>

<style>
  [data-state] {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--color-soft);
    font-size: var(--font-note);
    overflow-wrap: anywhere;
  }

  .dot {
    flex: none;
    inline-size: var(--space-2);
    block-size: var(--space-2);
    border-radius: var(--corner-control);
    background: var(--color-accent);
  }

  [data-state="offline"] .dot {
    background: var(--color-edge);
  }

  [data-state="problem"] .dot {
    background: var(--color-problem);
  }
</style>
