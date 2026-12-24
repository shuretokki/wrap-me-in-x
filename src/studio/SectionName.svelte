<script lang="ts">
  import Glyph from "./Glyph.svelte";

  interface Props {
    /** Name of a tab that lists work, or nothing for our default. */
    value: string;
    /** Whether a phone shows this now. */
    active: boolean;
    problem: string | undefined;
    onchange: (val: string) => void;
  }

  let { value, active, problem, onchange }: Props = $props();
</script>

<div class={["section", { active }]}>
  <label>
    <span class="visually-hidden">Section name</span>
    <input
      data-field="work-label"
      placeholder="Work"
      maxlength="20"
      aria-invalid={problem !== undefined}
      {value}
      oninput={(e) => onchange(e.currentTarget.value)}
    />
    <Glyph name="pencil" />
  </label>
  {#if problem !== undefined}<p role="alert">{problem}</p>{/if}
</div>

<style>
  label {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    border-block-end: var(--line-width) solid transparent;
    color: var(--color-soft);
    cursor: text;
  }

  input {
    field-sizing: content;
    min-inline-size: 0;
    min-block-size: var(--touch-size);
    border: 0;
    padding: 0;
    background: none;
    color: var(--color-ink);
    font: 600 var(--font-group)/1.2 var(--font-heading);
  }

  input::placeholder {
    color: var(--color-ink);
    opacity: 1;
  }

  input:focus-visible {
    outline: 0;
  }

  label:focus-within {
    border-block-end-color: var(--color-ink);
  }

  p {
    color: var(--color-problem);
    font-size: var(--font-note);
  }

  @media (width < 56.25em) {
    .section:not(.active) {
      display: none;
    }
  }
</style>
