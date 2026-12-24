<script lang="ts">
  import ColorPicker from "svelte-awesome-color-picker";
  import Glyph from "./Glyph.svelte";

  interface Props {
    label: string;
    value: string;
    problem: string | undefined;
    onchange: (hex: string) => void;
  }

  let { label, value, problem, onchange }: Props = $props();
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
    if (e.key === "Escape" && open) {
      open = false;
      row.querySelector("summary")?.focus();
    }
  }}
  onpointerdown={(e) => {
    if (open && !e.composedPath().includes(row)) {
      open = false;
    }
  }}
  onblur={() => {
    // a press inside our preview reaches only its own window.
    open = false;
  }}
/>

<details bind:this={row} name="colour" bind:open>
  <summary>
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
{#if problem !== undefined}<p role="alert">{problem}</p>{/if}

<style>
  details {
    --cp-bg-color: var(--color-raised);
    --cp-border-color: var(--color-line);
    --cp-text-color: var(--color-ink);
    --cp-input-color: var(--color-page);
    --cp-button-hover-color: var(--color-line);
    --focus-color: var(--color-accent);
    --picker-radius: var(--corner);
  }

  details :global(.wrapper) {
    box-sizing: content-box;
    inline-size: var(--picker-width);
    margin: 0;
    border: 0;
    border-radius: var(--corner);
    clip-path: var(--notch);
  }

  details :global(.wrapper :is(.track, .thumb, input)) {
    border-radius: var(--corner);
  }

  /* our only text mode needs no switch between modes. */
  details :global(.wrapper .button-like) {
    display: none;
  }

  details :global(.wrapper input) {
    block-size: var(--touch-size);
    font-size: var(--font-interface);
  }

  summary {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-block-size: var(--touch-size);
    cursor: pointer;
  }

  svg {
    inline-size: var(--open-button-size);
    block-size: var(--open-button-size);
    outline: var(--line-width) solid var(--color-line);
  }

  code {
    margin-inline-start: auto;
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  p {
    color: var(--color-problem);
    font-size: var(--font-note);
  }
</style>
