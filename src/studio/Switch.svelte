<script lang="ts">
  interface Props {
    label: string;
    checked: boolean;
    onchange: (on: boolean) => void;
    /** Finds this switch from our preview. */
    name?: string | undefined;
    onfocus?: () => void;
  }

  let { label, checked, onchange, name, onfocus }: Props = $props();
</script>

<label>
  {label}
  <input
    type="checkbox"
    data-field={name}
    {checked}
    {onfocus}
    onchange={(e) => onchange(e.currentTarget.checked)}
  />
</label>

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
    background:
      linear-gradient(var(--color-soft), var(--color-soft))
        var(--space-2) 50% / var(--space-3) var(--space-3) no-repeat,
      var(--color-line);
    clip-path: var(--notch);
    cursor: inherit;
  }

  input:checked {
    background:
      linear-gradient(var(--color-page), var(--color-page))
        calc(100% - var(--space-2)) 50% / var(--space-3) var(--space-3)
        no-repeat,
      var(--color-ink);
  }

  label:has(:focus-visible) {
    outline: var(--focus-width) solid var(--color-accent);
  }
</style>
