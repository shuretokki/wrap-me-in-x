<script lang="ts">
  import type { Calendar } from "../../lib/content/calendar";

  const DAYS_PER_WEEK = 7;
  let { calendar }: { calendar: Calendar } = $props();
  const total = $derived(calendar.total.toLocaleString("en"));
  const weeks = $derived.by(() => {
    const start = new Date(calendar.from).getUTCDay();
    const count = Math.ceil(
      (start + calendar.days.length) / DAYS_PER_WEEK,
    );
    return Array.from({ length: count }, (_, week) =>
      Array.from(
        { length: DAYS_PER_WEEK },
        (_, day) => calendar.days[week * DAYS_PER_WEEK + day - start],
      ),
    );
  });
</script>

<section aria-labelledby="github-contributions">
  <h2 id="github-contributions">Contributions</h2>
  <p aria-hidden="true">{total} in the last year</p>
  <div
    class="calendar"
    role="img"
    aria-label={`${total} GitHub contributions in the last year`}
  >
    {#each weeks as days, week (week)}
      <div class="week">
        {#each days as day, idx (idx)}
          <span class={["day", day === undefined ? "" : `level-${day}`]}
          ></span>
        {/each}
      </div>
    {/each}
  </div>
</section>

<style>
  section {
    container-type: inline-size;
  }

  h2 {
    padding: var(--space-4) var(--space-4) var(--space-2);
    border-block-end: var(--line-width) solid var(--color-line);
    font: 600 var(--font-name-bar)/1.4 var(--font-heading);
  }

  p {
    padding: var(--space-3) var(--space-4);
    color: var(--color-soft);
  }

  .calendar {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    gap: calc(var(--space-1) / 2);
    padding-inline: var(--space-4);
  }

  .week {
    display: grid;
    gap: calc(var(--space-1) / 2);
  }

  .day {
    aspect-ratio: 1;
    border-radius: var(--corner-cell);
  }

  .day:global(.level-0) {
    background: var(--color-raised);
  }

  .day:global(.level-1) {
    background: color-mix(
      in srgb,
      var(--color-accent) 25%,
      var(--color-page)
    );
  }

  .day:global(.level-2) {
    background: color-mix(
      in srgb,
      var(--color-accent) 50%,
      var(--color-page)
    );
  }

  .day:global(.level-3) {
    background: color-mix(
      in srgb,
      var(--color-accent) 75%,
      var(--color-page)
    );
  }

  .day:global(.level-4) {
    background: var(--color-accent);
  }

  @container (inline-size < 30em) {
    .week:nth-last-child(n + 27) {
      display: none;
    }
  }
</style>
