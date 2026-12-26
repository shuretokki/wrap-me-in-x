<script lang="ts">
  let {
    state,
    text,
  }: {
    state: "live" | "offline" | "problem";
    text: string;
  } = $props();
</script>

<p data-state={state}>
  <span aria-hidden="true"></span>
  {text}
</p>

<style>
  p {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--color-soft);
    font-size: var(--font-note);
    overflow-wrap: anywhere;
  }

  span {
    flex: none;
    inline-size: var(--space-2);
    block-size: var(--space-2);
    border-radius: var(--corner-control);
    background: var(--color-accent);
  }

  [data-state="offline"] span {
    background: var(--color-edge);
  }

  [data-state="problem"] span {
    background: var(--color-problem);
  }
</style>
