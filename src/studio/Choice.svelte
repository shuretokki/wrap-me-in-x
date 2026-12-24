<script lang="ts" generics="T extends string">
  interface Props {
    label: string;
    /** Groups these options, unique on this page. */
    name: string;
    /** Value, text and a font to show that text in. */
    options: ReadonlyArray<readonly [T, string, string?]>;
    /** Chosen option, or nothing when none fits. */
    value: T | undefined;
    onchange: (val: T) => void;
  }

  let { label, name, options, value, onchange }: Props = $props();
</script>

<div role="group" aria-label={label}>
  <h3>{label}</h3>
  <div class="options">
    {#each options as [id, text, font] (id)}
      <label>
        <input
          class="visually-hidden"
          type="radio"
          {name}
          checked={value === id}
          onchange={() => onchange(id)}
        />
        <span data-font={font}>{text}</span>
      </label>
    {/each}
  </div>
</div>

<style>
  h3 {
    margin: 0;
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  .options {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  span {
    display: grid;
    place-items: center;
    min-block-size: var(--touch-size);
    padding-inline: var(--space-3);
    color: var(--color-soft);
    cursor: pointer;
  }

  :checked + span {
    box-shadow: var(--shadow-active);
    color: var(--color-ink);
  }

  :focus-visible + span {
    outline: var(--focus-width) solid var(--color-accent);
    outline-offset: var(--space-1);
  }

  [data-font="pixelify"] {
    font-family: "Pixelify Sans Variable", sans-serif;
  }

  [data-font="jersey-10"] {
    font-size: var(--font-narrow);
    font-family: "Jersey 10", sans-serif;
  }

  [data-font="geist-pixel"] {
    font-family: "Geist Pixel Variable", sans-serif;
  }

  [data-font="bitcount"] {
    font-family: "Bitcount Prop Single Variable", sans-serif;
  }

  [data-font="hanken"] {
    font-family: "Hanken Grotesk Variable", sans-serif;
  }
</style>
