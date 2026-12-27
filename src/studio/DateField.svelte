<script lang="ts">
  import { shortDay } from "#lib/content/day.ts";
  import Button from "./Button.svelte";
  import IconButton from "./IconButton.svelte";

  interface Props {
    label: string;
    name: string;
    /** Text while no date is set. */
    empty: string;
    /** Year, optionally with a month and a day. */
    value: string;
    problem: string | undefined;
    onchange: (date: string | undefined) => void;
  }

  const months = Array.from({ length: 12 }, (_, i) =>
    new Intl.DateTimeFormat("en", {
      month: "short",
      timeZone: "UTC",
    }).format(Date.UTC(2024, i)),
  );
  const FIRST_YEAR = 1900;

  let { label, name, empty, value, problem, onchange }: Props =
    $props();
  const uid = $props.id();
  let card: HTMLElement;
  const now = new Date().getFullYear();
  const known = $derived(/^\d{4}(?:-\d{2}){0,2}$/.test(value));
  const parts = $derived(known ? value.split("-") : []);
  const year = $derived(Number(parts[0] ?? now));
  const month = $derived(Number(parts[1] ?? 0));
  const day = $derived(Number(parts[2] ?? 0));
  const days = $derived(new Date(year, month, 0).getDate());

  function save(...next: [number, number?, number?]) {
    const [y, m = 0, d = 0] = next;
    const two = (el: number) => String(el).padStart(2, "0");
    // a shorter month has no day 31.
    const last = new Date(y, m, 0).getDate();
    const text = [String(y).padStart(4, "0")];
    if (m > 0) {
      text.push(two(m));
    }
    if (m > 0 && d > 0) {
      text.push(two(Math.min(d, last)));
    }
    onchange(text.join("-"));
  }

  function setYear(next: number) {
    if (next >= FIRST_YEAR && next <= now + 1) {
      save(next, month, day);
    }
  }
</script>

{#snippet pick(
  group: string,
  text: string,
  checked: boolean,
  choose: () => void,
)}
  <label
    class={["studio-feedback", { whole: text.startsWith("Whole") }]}
  >
    <input
      class="visually-hidden"
      type="radio"
      name={`${uid}-${group}`}
      {checked}
      onchange={choose}
    />
    {text}
  </label>
{/snippet}

<div class="field">
  <label
    id={`${uid}-name`}
    class="studio-field-label"
    for={`${uid}-open`}>{label}</label
  >
  <Button
    id={`${uid}-open`}
    class="date-open studio-field"
    icon="calendar"
    data-field={name}
    popovertarget={uid}
    aria-labelledby={`${uid}-name ${uid}-open`}
    data-invalid={problem === undefined ? undefined : true}
    aria-describedby={problem === undefined
      ? undefined
      : `${uid}-problem`}
  >
    {known ? shortDay(value) : empty}
  </Button>
  {#if problem !== undefined}
    <p id={`${uid}-problem`} role="alert">{problem}</p>
  {/if}
  <div
    bind:this={card}
    id={uid}
    class="card"
    popover="auto"
    role="group"
    aria-label={`Date: ${label}`}
  >
    <div class="head">
      <output>{known ? shortDay(value) : "Pick a date"}</output>
      {#if value !== ""}
        <IconButton
          kind="danger"
          icon="trash"
          label="Remove date"
          title="Remove"
          onclick={() => {
            // closing first hands focus back to our date button.
            card.hidePopover();
            onchange(undefined);
          }}
        />
      {/if}
      <Button kind="main" onclick={() => card.hidePopover()}
        >Done</Button
      >
    </div>
    <div class="year">
      <button
        class="studio-feedback"
        type="button"
        aria-label="Year before"
        onclick={() => setYear(year - 1)}>−</button
      >
      <input
        class="studio-field"
        type="text"
        inputmode="numeric"
        maxlength="4"
        aria-label="Year"
        value={year}
        onchange={(e) => {
          setYear(Number(e.currentTarget.value));
          e.currentTarget.value = String(year);
        }}
      />
      <button
        class="studio-feedback"
        type="button"
        aria-label="Year after"
        onclick={() => setYear(year + 1)}>+</button
      >
    </div>
    <div class="months" role="radiogroup" aria-label="Month">
      {@render pick("month", "Whole year", known && month === 0, () =>
        save(year),
      )}
      {#each months as month_, i (month_)}
        {@render pick("month", month_, month === i + 1, () =>
          save(year, i + 1, day),
        )}
      {/each}
    </div>
    {#if month > 0}
      <div class="days" role="radiogroup" aria-label="Day">
        {@render pick("day", "Whole month", day === 0, () =>
          save(year, month),
        )}
        {#each { length: days }, i (i)}
          {@render pick("day", String(i + 1), day === i + 1, () =>
            save(year, month, i + 1),
          )}
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .field {
    display: grid;
    gap: var(--space-1);
  }

  .field > :global(.date-open) {
    --glyph-size: var(--small-glyph-size);

    justify-content: start;
  }

  .head {
    display: flex;
    position: sticky;
    inset-block-start: calc(-1 * var(--space-3));
    z-index: 1;
    background: var(--color-raised);
  }

  output {
    flex: 1;
    align-self: center;
    padding-inline-start: var(--space-2);
    font-weight: 600;
    white-space: nowrap;
  }

  p {
    color: var(--color-problem);
    font-size: var(--font-note);
  }

  .card {
    inset: auto;
    position-area: block-end span-inline-end;
    position-try-fallbacks:
      flip-block,
      flip-inline,
      flip-block flip-inline;
    overflow: auto;
    overscroll-behavior: contain;
    max-inline-size: calc(100vi - 2 * var(--space-3));
    margin: var(--space-1) 0;
    border: var(--line-width) solid var(--color-line);
    border-radius: var(--corner-large);
    padding: var(--space-3);
    background: var(--color-raised);
    color: var(--color-ink);
    font-variant-numeric: tabular-nums;
  }

  .card:popover-open {
    display: grid;
    gap: var(--space-3);
  }

  .year {
    display: grid;
    grid-template-columns: var(--touch-size) minmax(0, 1fr) var(
        --touch-size
      );
  }

  .year button {
    min-block-size: var(--touch-size);
    border-radius: var(--corner-control);
    background: var(--interaction-color, transparent);
    font-size: var(--text-heading);
  }

  .year input {
    min-inline-size: 0;
    border: 0;
    color: inherit;
    font: 600 var(--text-heading)/1.2 var(--font-heading);
    text-align: center;
  }

  .months {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
  }

  .days {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    border-block-start: var(--line-width) solid var(--color-line);
    padding-block-start: var(--space-3);
  }

  .card label {
    position: relative;
    display: grid;
    place-items: center;
    min-inline-size: var(--day-size);
    min-block-size: var(--touch-size);
    border-radius: var(--corner);
    background: var(--interaction-color, transparent);
    cursor: pointer;
  }

  .whole {
    grid-column: 1 / -1;
  }

  label:has(:checked) {
    background: color-mix(
      in srgb,
      var(--color-ink) 84%,
      var(--interaction-color, var(--color-ink))
    );
    color: var(--color-page);
    font-weight: 600;
  }

  label:has(:focus-visible) {
    text-decoration: underline var(--line-width);
    text-underline-offset: var(--space-1);
  }

  /* a sheet leaves its chosen date and a way out in reach. */
  @media (width < 56.25em) {
    .card {
      position-area: none;
      inset: auto 0 0;
      inline-size: 100%;
      max-inline-size: none;
      max-block-size: 100dvh;
      margin: 0;
      border-inline: 0;
      border-block-end: 0;
    }

    .card::backdrop {
      background: var(--color-veil);
    }
  }
</style>
