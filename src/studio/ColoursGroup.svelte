<script lang="ts">
  import type { Look } from "#lib/content/schema.ts";
  import Choice from "./Choice.svelte";
  import ColourField from "./ColourField.svelte";
  import Group from "./Group.svelte";
  import { buttonColours, defaultColours, palettes } from "./presets";
  import Sample from "./Sample.svelte";

  interface Props {
    look: Look;
    problems: Map<string, string>;
    active: boolean;
    set: (name: string, next: Partial<Look>) => void;
  }

  const themes = ["light", "dark"] as const;
  const colours = [
    ["page", "Page"],
    ["text", "Text"],
    ["accent", "Accent"],
    ["picture", "Picture effect"],
    ["background", "Background"],
  ] as const;

  let { look, problems, active, set }: Props = $props();
  const same = (a: unknown, b: unknown) =>
    JSON.stringify(a ?? {}) === JSON.stringify(b ?? {});
</script>

{#snippet colour(id: string)}<Sample kind="color" {id} />{/snippet}

<Group label="Colours" {active}>
  <div class="swatches">
    {#each palettes as { name, colours: set_ } (name)}
      <label>
        <input
          class="visually-hidden"
          type="radio"
          name="palette"
          checked={same(look.light, set_.light) &&
            same(look.dark, set_.dark)}
          onchange={() => set("palette!", set_)}
        />
        <span
          class="swatch shaped"
          style:--swatch-page={set_.light?.page ??
            defaultColours.light.page}
          style:--swatch-ink={set_.light?.picture ??
            defaultColours.light.picture}
        ></span>
        {name}
      </label>
    {/each}
  </div>
  <Choice
    label="Button colour"
    name="button-colour"
    preview={colour}
    options={buttonColours}
    value={look.buttons?.color ?? "text"}
    onchange={(color) =>
      set("buttonColour", { buttons: { ...look.buttons, color } })}
  />
  <details>
    <summary>Custom colours</summary>
    {#each themes as theme (theme)}
      <h3>{theme === "light" ? "Light page" : "Dark page"}</h3>
      {#each colours as [name, label] (name)}
        {const problem = $derived(
          problems.get(`look.${theme}.${name}`),
        )}
        <ColourField
          {label}
          name={`${theme}-${name}`}
          value={look[theme]?.[name] ?? defaultColours[theme][name]}
          {problem}
          onchange={(hex) =>
            set(`${theme}.${name}`, {
              [theme]: { ...look[theme], [name]: hex },
            })}
        />
      {/each}
    {/each}
  </details>
</Group>

<style>
  .swatches {
    display: grid;
    grid-template-columns: repeat(
      auto-fit,
      minmax(var(--touch-size), 1fr)
    );
    gap: var(--space-3);
  }

  .swatches label {
    display: grid;
    gap: var(--space-1);
    font-size: var(--font-note);
    cursor: pointer;
  }

  .swatch {
    block-size: var(--touch-size);
    background: linear-gradient(
      135deg,
      var(--swatch-page) 50%,
      var(--swatch-ink) 0
    );
    box-shadow: var(--shadow-swatch);
  }

  .swatches label:has(:checked) {
    box-shadow: var(--shadow-chosen);
  }

  .swatches :focus-visible + span {
    outline: var(--focus-width) solid var(--color-accent);
    outline-offset: calc(-1 * var(--focus-width));
  }

  summary {
    min-block-size: var(--touch-size);
    align-content: center;
    font-weight: 600;
    cursor: pointer;
  }

  h3 {
    margin: 0;
    padding-block-start: var(--space-2);
    color: var(--color-soft);
    font-size: var(--font-note);
  }
</style>
