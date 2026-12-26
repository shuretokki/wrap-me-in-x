<script lang="ts">
  interface Props {
    label: string;
    value: string;
    onchange: (val: string) => void;
    /** Runs when a visitor starts on this field. */
    onfocus?: () => void;
    type?: "text" | "url" | "email" | "tel";
    long?: boolean;
    hint?: string;
    problem?: string | undefined;
    name: string;
    placeholder?: string;
    maxlength?: number;
    /** Keyboard that a phone shows. */
    inputmode?: "email" | "tel" | "url";
    /** Fixed text before a value, such as "@". */
    prefix?: string | undefined;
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
    prefix,
    inputmode,
    list,
  }: Props = $props();
  const uid = $props.id();
  const note = $derived(problem ?? hint);

  // people paste addresses with and without their start.
  function complete(val: string) {
    const bare = type === "url" && val !== "" && !/^[a-z]+:/i.test(val);
    if (bare) {
      onchange(`https://${val.trim()}`);
    }
  }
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
    <div class="box">
      {#if prefix !== undefined}<span>{prefix}</span>{/if}
      <input
        id={uid}
        data-field={name}
        {type}
        {inputmode}
        {list}
        aria-invalid={problem !== undefined}
        aria-describedby={note === undefined
          ? undefined
          : `${uid}-note`}
        {value}
        {placeholder}
        {maxlength}
        onblur={(e) => complete(e.currentTarget.value)}
        {onfocus}
        oninput={(e) => onchange(e.currentTarget.value)}
      />
    </div>
  {/if}
  {#if long && maxlength !== undefined}
    <p class="count">{value.length} / {maxlength}</p>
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

  .box {
    display: flex;
    align-items: center;
  }

  span {
    flex: none;
    padding-inline-start: var(--space-2);
    color: var(--color-soft);
  }

  input,
  textarea {
    inline-size: 100%;
    min-inline-size: 0;
    min-block-size: var(--field-height);
    border: 0;
    padding: var(--space-1) var(--space-2);
    background: none;
    color: inherit;
    font: inherit;
    resize: none;
  }

  .box,
  .field > textarea {
    border-radius: var(--corner-large);
    background: var(--color-raised);
  }

  .field > textarea {
    border-block-end: var(--line-width) solid transparent;
  }

  span + input {
    padding-inline-start: var(--space-1);
  }

  /* a brighter box and a white line replace a ring here. */
  :is(input, textarea):focus-visible {
    outline: 0;
  }

  .box:focus-within,
  .field > textarea:focus-visible {
    outline: var(--line-width) solid var(--color-ink);
    outline-offset: calc(-1 * var(--line-width));
    background: var(--color-focus);
  }

  p {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  .count {
    text-align: end;
    font-variant-numeric: tabular-nums;
  }

  .problem {
    color: var(--color-problem);
  }

  .box:has([aria-invalid="true"]) {
    box-shadow: var(--shadow-field-problem);
  }

  .field > [aria-invalid="true"] {
    border-block-end-color: var(--color-problem);
  }
</style>
