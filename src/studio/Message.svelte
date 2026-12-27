<script lang="ts">
  import Button from "./Button.svelte";

  let {
    text,
    note,
    problem = false,
    action,
  }: {
    text: string;
    note?: string;
    problem?: boolean;
    action?:
      | {
          label: string;
          accessibleName?: string;
          run: () => void;
          main?: boolean;
        }
      | undefined;
  } = $props();
</script>

<div class="message">
  <p role={problem ? "alert" : "status"} class={{ problem }}>
    {text}
    {#if note !== undefined}<small>{note}</small>{/if}
  </p>
  {#if action !== undefined}
    <Button
      slim
      kind={action.main ? "main" : "normal"}
      aria-label={action.accessibleName}
      onclick={action.run}
    >
      {action.label}
    </Button>
  {/if}
</div>

<style>
  .message {
    --button-base: var(--color-line);

    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
    border-radius: var(--space-4);
    padding-block: var(--space-2);
    padding-inline: var(--space-4) var(--space-2);
    background: var(--color-raised);
  }

  p {
    flex: 1;
    min-inline-size: 0;
    font-size: var(--font-note);
    overflow-wrap: anywhere;
  }

  small {
    display: block;
    color: var(--color-soft);
    font-size: inherit;
  }

  .problem {
    color: var(--color-problem);
  }
</style>
