<script lang="ts">
  interface Props {
    label: string;
    min: number;
    max: number;
    step?: number;
    value: number;
    onchange: (val: number) => void;
  }

  let { label, min, max, step = 1, value, onchange }: Props = $props();
</script>

<label>
  <span>{label}</span>
  <input
    type="range"
    {min}
    {max}
    {step}
    {value}
    oninput={(e) => onchange(e.currentTarget.valueAsNumber)}
  />
  <output>{Math.round(value * 100) / 100}</output>
</label>

<style>
  label {
    display: grid;
    grid-template-columns: var(--range-label) 1fr var(--range-value);
    align-items: center;
    gap: var(--space-3);
    min-block-size: var(--touch-size);
  }

  span {
    color: var(--color-soft);
    font-size: var(--font-note);
    font-weight: 600;
  }

  input {
    inline-size: 100%;
    accent-color: var(--color-accent);
  }

  output {
    text-align: end;
    font-variant-numeric: tabular-nums;
  }
</style>
