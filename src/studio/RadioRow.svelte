<script lang="ts">
  import type glyphs from "./glyphs.json";
  import ListRow from "./ListRow.svelte";

  let {
    label,
    note,
    icon,
    name,
    value,
    checked,
    disabled = false,
    onchange,
  }: {
    label: string;
    note: string;
    icon: keyof typeof glyphs;
    name: string;
    value: string;
    checked: boolean;
    disabled?: boolean;
    onchange: (value: string) => void;
  } = $props();
  const uid = $props.id();
</script>

<label class={disabled ? undefined : "studio-feedback"}>
  <ListRow name={label} {note} {icon} noteId={uid}>
    {#snippet end()}
      <input
        class="studio-choice"
        type="radio"
        {name}
        {value}
        {checked}
        {disabled}
        aria-label={label}
        aria-describedby={uid}
        onchange={() => onchange(value)}
      />
    {/snippet}
  </ListRow>
</label>

<style>
  label {
    display: block;
    border-radius: var(--space-4);
    background: var(--interaction-color, transparent);
    cursor: pointer;
  }

  label:has(:disabled) {
    cursor: default;
  }
</style>
