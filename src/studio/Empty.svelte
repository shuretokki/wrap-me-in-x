<script lang="ts">
  import Button from "./Button.svelte";

  let {
    title,
    note,
    action,
  }: {
    title: string;
    note: string;
    action?: { label: string; run: () => void };
  } = $props();
</script>

<div class="empty">
  <p><strong>{title}</strong></p>
  <p class="note">{note}</p>
  {#if action !== undefined}
    <Button onclick={action.run}>{action.label}</Button>
  {/if}
</div>

<style>
  .empty {
    display: grid;
    justify-items: center;
    gap: var(--space-1);
    border: var(--line-width) solid var(--color-line);
    border-radius: var(--space-6);
    padding: var(--space-4);
    text-align: center;
  }

  .note {
    color: var(--color-soft);
    font-size: var(--font-note);
  }
</style>
