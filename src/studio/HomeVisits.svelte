<script lang="ts">
  import AddressText from "./AddressText.svelte";
  import StatusDot from "./StatusDot.svelte";

  let {
    visits,
    pages,
    address,
    published,
    moderated,
  }: {
    visits: { week: number; month: number } | undefined;
    pages: string;
    address: string;
    published: boolean;
    moderated: boolean;
  } = $props();

  const number = new Intl.NumberFormat("en");
  const count = $derived(
    number.format(visits?.month ? visits.week : 0),
  );
</script>

<div class="visits">
  {#if published && visits !== undefined}
    <p class="total">
      <span class="count" data-long={count.length > 6 || undefined}>
        {count}
      </span>
      {#if visits.month === 0}
        visits so far
      {:else if visits.week === 1}
        visit in 7 days
      {:else}
        visits in 7 days
      {/if}
    </p>
    <p class="note">
      {#if visits.month === 0}
        Share your link to get your first one.
      {:else}
        {number.format(visits.month)} in 30 days. Your own visits count too.
      {/if}
    </p>
  {:else}
    {#if !published}
      <StatusDot
        state={moderated ? "problem" : "offline"}
        text="Offline"
      />
    {/if}
    <AddressText {pages} {address} />
  {/if}
</div>

<style>
  .visits {
    display: grid;
    align-content: start;
    gap: var(--space-2);
    container-type: inline-size;
  }

  .total {
    font-size: var(--text-title);
    font-weight: var(--weight-label);
  }

  .count {
    display: block;
    font-size: var(--text-count);
    line-height: 1;
    overflow-wrap: anywhere;
  }

  [data-long] {
    font-size: var(--text-count-long);
  }

  .note {
    color: var(--color-soft);
    font-size: var(--font-note);
  }
</style>
