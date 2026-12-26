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

<label class={[{ disabled }]}>
  {#if icon === undefined}
    {label}
    {@render control()}
  {:else}
    <ListRow
      name={label}
      note={hint ?? ""}
      {icon}
      end={control}
      noteId={uid}
    />
  {/if}
</label>
{#if note !== undefined && icon === undefined}
  <p id={uid} class={[{ problem }]}>{note}</p>
{/if}

<style>
  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-block-size: var(--touch-size);
    cursor: pointer;
  }

  input {
    flex: none;
    appearance: none;
    inline-size: var(--switch-width);
    block-size: var(--switch-height);
    margin: 0;
    border-radius: var(--corner);
    background:
      radial-gradient(closest-side, var(--color-soft) 90%, transparent)
        var(--space-2) 50% / var(--space-3) var(--space-3) no-repeat,
      var(--color-line);
    cursor: inherit;
  }

  input:checked {
    background:
      radial-gradient(closest-side, var(--color-page) 90%, transparent)
        calc(100% - var(--space-2)) 50% / var(--space-3) var(--space-3)
        no-repeat,
      var(--color-ink);
  }

  label:has(:focus-visible) {
    outline: var(--focus-width) solid var(--color-accent);
  }

  .disabled,
  p {
    color: var(--color-soft);
  }

  .disabled {
    cursor: default;
  }

  p {
    font-size: var(--font-note);
  }

  .problem {
    color: var(--color-problem);
  }
</style>
