<script lang="ts">
  import { shortDay } from "#lib/content/day.ts";
  import Glyph from "./Glyph.svelte";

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
  <label class={{ whole: text.startsWith("Whole") }}>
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
  <label id={`${uid}-name`} class="name" for={`${uid}-open`}
    >{label}</label
  >
  <button
    id={`${uid}-open`}
    class="open"
    type="button"
    data-field={name}
    popovertarget={uid}
    aria-labelledby={`${uid}-name ${uid}-open`}
  >
    <Glyph name="calendar" />
    {known ? shortDay(value) : empty}
  </button>
  {#if problem !== undefined}<p role="alert">{problem}</p>{/if}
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
        <button
          class="clear"
          type="button"
          aria-label="Remove date"
          title="Remove"
          onclick={() => {
            // closing first hands focus back to our date button.
            card.hidePopover();
            onchange(undefined);
          }}><Glyph name="trash" /></button
        >
      {/if}
      <button
        class="done"
        type="button"
        onclick={() => card.hidePopover()}>Done</button
      >
    </div>
    <div class="year">
      <button
        type="button"
        aria-label="Year before"
        onclick={() => setYear(year - 1)}>−</button
      >
      <input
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

  .name {
    color: var(--color-soft);
    font-size: var(--font-note);
    font-weight: 600;
  }

  .open,
  .clear {
    --glyph-size: var(--small-glyph-size);

    display: flex;
    align-items: center;
    gap: var(--space-2);
    white-space: nowrap;
  }

  .open {
    min-block-size: var(--field-height);
    outline-offset: var(--space-1);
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

  .head button {
    min-inline-size: var(--touch-size);
    min-block-size: var(--touch-size);
  }

  .clear {
    justify-content: center;
    color: var(--color-remove);
  }

  .done {
    border-radius: var(--corner);
    padding-inline: var(--space-3);
    background: var(--color-ink);
    color: var(--color-page);
    font-weight: 600;
  }

  .done:focus-visible {
    text-decoration: underline var(--line-width);
    text-underline-offset: var(--space-1);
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
    font-size: var(--font-group);
  }

  .year input {
    min-inline-size: 0;
    border: 0;
    background: none;
    color: inherit;
    font: 600 var(--font-group)/1.2 var(--font-heading);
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
    cursor: pointer;
  }

  .whole {
    grid-column: 1 / -1;
  }

  label:has(:checked) {
    background: var(--color-ink);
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

  @media (hover: hover) and (pointer: fine) {
    label:not(:has(:checked)):hover {
      background: var(--color-focus);
    }
  }
</style>
