<script lang="ts">
  import type { Work } from "../../lib/content/schema";

  let { entry }: { entry: Pick<Work, "role" | "result"> } = $props();
  const role = $derived(entry.role?.trim());
  const result = $derived(entry.result?.trim());
</script>

{#if role || result}
  <dl>
    {#if role}
      <div>
        <dt>Role</dt>
        <dd>{role}</dd>
      </div>
    {/if}
    {#if result}
      <div>
        <dt>Result</dt>
        <dd>{result}</dd>
      </div>
    {/if}
  </dl>
{/if}

<style>
  dl {
    display: grid;
    gap: var(--space-1);
    margin-block-start: var(--space-2);
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  div {
    display: flex;
    gap: var(--space-2);
  }

  dt {
    font-weight: 600;
  }

  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
</style>
