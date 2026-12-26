<script lang="ts">
  import ColorPicker from "svelte-awesome-color-picker";
  import Glyph from "./Glyph.svelte";

  interface Props {
    label: string;
    /** Finds this colour from our list of problems. */
    name: string;
    value: string;
    problem: string | undefined;
    onchange: (hex: string) => void;
  }

  let { label, name, value, problem, onchange }: Props = $props();
  const uid = $props.id();
  let open = $state(false);
  let row: HTMLDetailsElement;

  // this picker also passes on codes without "#" or with opacity.
  function take(hex: string | null) {
    const code = /^#?([\da-f]{6})(?:[\da-f]{2})?$/i.exec(
      hex ?? "",
    )?.[1];
    if (code !== undefined && `#${code}` !== value) {
      onchange(`#${code}`);
    }
  }
</script>

<svelte:window
  onkeydown={(e) => {
    // `open` learns of a press only after a toggle event.
    if (e.key === "Escape" && row.open) {
      row.open = false;
      row.querySelector("summary")?.focus();
    }
  }}
  onpointerdown={(e) => {
    if (row.open && !e.composedPath().includes(row)) {
      row.open = false;
    }
  }}
  onblur={() => {
    // a press inside our preview reaches only its own window.
    row.open = false;
  }}
/>

<details bind:this={row} name="colour" bind:open>
  <summary
    class="studio-field"
    data-field={name}
    data-invalid={problem === undefined ? undefined : true}
    aria-describedby={problem === undefined
      ? undefined
      : `${uid}-problem`}
  >
    <svg viewBox="0 0 1 1" aria-hidden="true">
      <rect width="1" height="1" fill={value} />
    </svg>
    {label}
    <code>{value}</code>
    {#if open}<Glyph name="check" />{/if}
  </summary>
  {#if open}
    <ColorPicker
      hex={value}
      isDialog={false}
      isAlpha={false}
      sliderDirection="horizontal"
      textInputModes={["hex"]}
      onInput={({ hex }) => take(hex)}
    />
  {/if}
</details>
{#if problem !== undefined}
  <p id={`${uid}-problem`} role="alert">{problem}</p>
{/if}

<style>
  details {
    --cp-bg-color: var(--color-raised);
    --cp-border-color: var(--color-line);
    --cp-text-color: var(--color-ink);
    --cp-input-color: var(--color-page);
    --cp-button-hover-color: var(--color-hover);
    --focus-color: var(--color-accent);
    --picker-radius: var(--corner-large);

    margin-block-start: var(--space-2);
  }

  details :global(.wrapper) {
    box-sizing: content-box;
    inline-size: min(100%, var(--picker-width));
    margin: 0;
    border: 0;
    border-radius: var(--corner-large);
  }

  details :global(.wrapper *) {
    border-radius: var(--corner-large);
  }

  /* a finger here picks a colour, and must not scroll our panel. */
  details :global(.wrapper :is(.picker, .slider)) {
    touch-action: none;
  }

  /* our only text mode needs no switch between modes. */
  details :global(.wrapper .button-like) {
    display: none;
  }

  details :global(.wrapper input) {
    block-size: var(--touch-size);
    font-family: var(--font-text);
    font-size: var(--text-body);
    font-variant-numeric: tabular-nums;
  }

  summary {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-block-size: var(--touch-size);
    padding-inline: var(--space-3);
    cursor: pointer;
  }

  svg {
    inline-size: var(--open-button-size);
    block-size: var(--open-button-size);
    border-radius: var(--corner);
    outline: var(--line-width) solid var(--color-line);
  }

  code {
    margin-inline-start: auto;
    color: var(--color-soft);
    font-family: var(--font-text);
    font-size: var(--font-note);
    font-variant-numeric: tabular-nums;
  }

  p {
    margin-block-start: var(--space-1);
    color: var(--color-problem);
    font-size: var(--font-note);
  }
</style>
