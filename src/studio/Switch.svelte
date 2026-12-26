<script lang="ts">
  import type glyphs from "./glyphs.json";
  import ListRow from "./ListRow.svelte";

  interface Props {
    label: string;
    checked: boolean;
    onchange: (on: boolean) => void;
    /** Finds this switch from our preview. */
    name?: string | undefined;
    onfocus?: () => void;
    disabled?: boolean;
    hint?: string | undefined;
    problem?: string | undefined;
    icon?: keyof typeof glyphs;
  }

  let {
    label,
    checked,
    onchange,
    name,
    onfocus,
    disabled = false,
    hint,
    problem,
    icon,
  }: Props = $props();
  const uid = $props.id();
  const note = $derived(problem ?? hint);
</script>

{#snippet control()}
  <input
    type="checkbox"
    role={icon === undefined ? undefined : "switch"}
    data-field={name}
    {checked}
    {disabled}
    {onfocus}
    aria-invalid={problem === undefined ? undefined : true}
    aria-label={icon === undefined ? undefined : label}
    aria-describedby={note === undefined ? undefined : uid}
    onchange={(e) => onchange(e.currentTarget.checked)}
  />
{/snippet}

<label class={[{ disabled }, !disabled && "studio-feedback"]}>
  {#if icon === undefined}
    {label}
    {@render control()}
  {:else}
    <ListRow
      name={label}
      note={problem === undefined ? (hint ?? "") : ""}
      {icon}
      end={control}
      noteId={problem === undefined ? uid : `${uid}-hint`}
    />
  {/if}
</label>
{#if note !== undefined && (icon === undefined || problem !== undefined)}
  <p id={uid} class={[{ problem }]}>{note}</p>
{/if}

<style>
  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-block-size: var(--touch-size);
    border-radius: var(--space-4);
    background: var(--interaction-color, transparent);
    cursor: pointer;
  }

  input {
    flex: none;
    appearance: none;
    inline-size: var(--switch-width);
    block-size: var(--switch-height);
    margin: 0;
    border-radius: var(--corner-control);
    background:
      radial-gradient(closest-side, var(--color-ink) 95%, transparent)
        var(--space-1) 50% / var(--space-5) var(--space-5) no-repeat,
      var(--color-edge);
    cursor: inherit;
  }

  input:checked {
    background:
      radial-gradient(closest-side, var(--color-page) 95%, transparent)
        calc(100% - var(--space-1)) 50% / var(--space-5) var(--space-5)
        no-repeat,
      var(--color-accent);
  }

  [aria-invalid="true"] {
    box-shadow: var(--shadow-field-problem);
  }

  input:focus-visible {
    outline: var(--focus-width) solid var(--color-accent);
    outline-offset: var(--line-width);
  }

  .disabled,
  p {
    color: var(--color-soft);
  }

  .disabled {
    opacity: 0.35;
    cursor: default;
  }

  p {
    font-size: var(--font-note);
  }

  .problem {
    color: var(--color-problem);
  }
</style>
