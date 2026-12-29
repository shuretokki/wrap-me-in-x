<script lang="ts">
  interface TextProps {
    label: string;
    value: string;
    onchange: (val: string) => void;
    /** Runs when a visitor starts on this field. */
    onfocus?: () => void;
    type?: "text" | "url" | "email" | "tel";
    long?: boolean;
    disabled?: boolean;
    el?: HTMLInputElement | HTMLTextAreaElement | undefined;
    hint?: string | undefined;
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
    submit?: boolean;
    required?: boolean;
    autocapitalize?: "characters";
    spellcheck?: boolean;
  }

  interface HiddenProps extends Partial<Omit<TextProps, "type">> {
    type: "hidden";
    name: string;
    value: string;
  }

  let {
    label,
    value,
    onchange,
    onfocus,
    type = "text",
    long = false,
    disabled = false,
    el = $bindable(),
    hint,
    problem,
    name,
    placeholder,
    maxlength,
    prefix,
    inputmode,
    list,
    submit = false,
    required,
    autocapitalize,
    spellcheck,
  }: TextProps | HiddenProps = $props();
  const uid = $props.id();
  const note = $derived(problem ?? hint);

  // people paste addresses with and without their start.
  function complete(val: string) {
    const bare = type === "url" && val !== "" && !/^[a-z]+:/i.test(val);
    if (bare) {
      onchange?.(`https://${val.trim()}`);
    }
  }
</script>

{#if type === "hidden"}
  <input type="hidden" {name} {value} />
{:else}
  <div class="field">
    <label class="studio-field-label" for={uid}>{label}</label>
    {#if long}
      <textarea
        class="studio-field"
        bind:this={el}
        id={uid}
        data-field={name}
        name={submit ? name : undefined}
        rows="3"
        aria-invalid={problem !== undefined}
        aria-describedby={note === undefined
          ? undefined
          : `${uid}-note`}
        {value}
        {placeholder}
        {maxlength}
        {required}
        {autocapitalize}
        {spellcheck}
        {disabled}
        {onfocus}
        oninput={(e) => onchange?.(e.currentTarget.value)}></textarea>
    {:else}
      <div class="box studio-field">
        {#if prefix !== undefined}<span>{prefix}</span>{/if}
        <input
          bind:this={el}
          id={uid}
          data-field={name}
          name={submit ? name : undefined}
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
          {required}
          {autocapitalize}
          {spellcheck}
          {disabled}
          onblur={(e) => complete(e.currentTarget.value)}
          {onfocus}
          oninput={(e) => onchange?.(e.currentTarget.value)}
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
{/if}

<style>
  .field {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-1);
  }

  .box {
    display: flex;
    align-items: center;
  }

  span {
    flex: none;
    padding-inline-start: var(--space-4);
    color: var(--color-soft);
  }

  input,
  textarea {
    inline-size: 100%;
    min-inline-size: 0;
    min-block-size: var(--field-height);
    border: 0;
    padding: var(--space-2) var(--space-4);
    color: inherit;
    font: inherit;
    resize: none;
  }

  input {
    background: transparent;
  }

  span + input {
    padding-inline-start: var(--space-1);
  }

  input:focus-visible {
    outline: 0;
  }

  .field:has(:disabled) {
    opacity: 0.35;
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
</style>
