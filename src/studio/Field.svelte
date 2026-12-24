<script lang="ts">
  interface Props {
    label: string;
    value: string;
    onchange: (val: string) => void;
    /** Runs when a visitor starts on this field. */
    onfocus?: () => void;
    type?: "text" | "url" | "date";
    long?: boolean;
    hint?: string;
    problem?: string | undefined;
    name: string;
    placeholder?: string;
    maxlength?: number;
    /** Suggestions to pick from. */
    list?: string;
  }

  let {
    label,
    value,
    onchange,
    onfocus,
    type = "text",
    long = false,
    hint,
    problem,
    name,
    placeholder,
    maxlength,
    list,
  }: Props = $props();
  const uid = $props.id();
  const note = $derived(problem ?? hint);
</script>

<div class="field">
  <label for={uid}>{label}</label>
  {#if long}
    <textarea
      id={uid}
      data-field={name}
      rows="3"
      aria-invalid={problem !== undefined}
      aria-describedby={note === undefined ? undefined : `${uid}-note`}
      {value}
      {placeholder}
      {maxlength}
      {onfocus}
      oninput={(e) => onchange(e.currentTarget.value)}></textarea>
  {:else}
    <input
      id={uid}
      data-field={name}
      {type}
      {list}
      aria-invalid={problem !== undefined}
      aria-describedby={note === undefined ? undefined : `${uid}-note`}
      {value}
      {placeholder}
      {maxlength}
      {onfocus}
      oninput={(e) => onchange(e.currentTarget.value)}
    />
  {/if}
  {#if note !== undefined}
    <p id={`${uid}-note`} class={{ problem }}>{note}</p>
  {/if}
</div>

<style>
  .field {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-1);
  }

  label {
    color: var(--color-soft);
    font-size: var(--font-note);
    font-weight: 600;
  }

  .field:focus-within label {
    color: var(--color-ink);
  }

  input,
  textarea {
    inline-size: 100%;
    min-block-size: var(--touch-size);
    border: 0;
    border-block-end: var(--line-width) solid var(--color-line);
    padding: var(--space-2) var(--space-3);
    background: var(--color-raised);
    color: inherit;
    font: inherit;
    field-sizing: content;
    resize: none;
  }

  :is(input, textarea):focus-visible {
    outline: var(--line-width) solid var(--color-accent);
    border-block-end-color: var(--color-accent);
  }

  p {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  .problem {
    color: var(--color-problem);
  }

  [aria-invalid="true"] {
    border-block-end-color: var(--color-problem);
  }
</style>
