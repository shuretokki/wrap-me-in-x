<script lang="ts">
  import type { Look } from "../lib/content/schema";
  import type { Draft } from "./draft.svelte";
  import Choice from "./Choice.svelte";
  import Group from "./Group.svelte";
  import PicturePicker from "./PicturePicker.svelte";
  import {
    backgroundNames,
    fontNames,
    palettes,
    patternNames,
  } from "./presets";
  import RangeField from "./RangeField.svelte";

  interface Props {
    draft: Draft;
    problems: Map<string, string>;
    group: string;
  }

  const defaults = {
    light: {
      page: "#ffffff",
      text: "#17181f",
      accent: "#3448d6",
      picture: "#2938b8",
      background: "#dfe0e6",
    },
    dark: {
      page: "#171b31",
      text: "#e8ebf8",
      accent: "#97a5ff",
      picture: "#b3c2ff",
      background: "#2a304f",
    },
  };
  const themes = ["light", "dark"] as const;
  const colours = [
    ["page", "Page"],
    ["text", "Text"],
    ["accent", "Accent"],
    ["picture", "Picture effect"],
    ["background", "Background"],
  ] as const;

  let { draft, problems, group }: Props = $props();
  const look = $derived(draft.docs.look);
  const background = $derived(look.background ?? {});
  const pictures = $derived(look.pictures ?? {});
  const categories = $derived([
    { key: "headingFont", label: "Headings", fallback: "pixelify" },
    { key: "bodyFont", label: "Text", fallback: "atkinson" },
    {
      key: "buttonFont",
      label: "Buttons",
      fallback: look.headingFont ?? "pixelify",
    },
  ] as const);
  const same = (a: unknown, b: unknown) =>
    JSON.stringify(a ?? {}) === JSON.stringify(b ?? {});

  function set(name: string, next: Partial<Look>) {
    draft.change(`look.${name}`, { look: { ...look, ...next } });
  }

  function setBackground(name: string, next: Look["background"]) {
    set(`background.${name}`, {
      background: { ...background, ...next },
    });
  }

  const patternOf = (own: NonNullable<Look["pictures"]>) =>
    own.effect === "none" ? "none" : (own.pattern ?? "squares");

  function withPattern(id: (typeof patternNames)[number][0]) {
    return id === "none"
      ? { effect: id }
      : { effect: "shader" as const, pattern: id };
  }
</script>

<Group label="Colours" active={group === "colours"}>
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
          class="swatch notched"
          style:--swatch-page={set_.light?.page ?? defaults.light.page}
          style:--swatch-ink={set_.light?.picture ??
            defaults.light.picture}
        ></span>
        {name}
      </label>
    {/each}
  </div>
  <details>
    <summary>Your own colours</summary>
    {#each themes as theme (theme)}
      <h3>{theme === "light" ? "Light page" : "Dark page"}</h3>
      {#each colours as [name, label] (name)}
        {const problem = $derived(
          problems.get(`look.${theme}.${name}`),
        )}
        <label class="check">
          <input
            type="color"
            value={look[theme]?.[name] ?? defaults[theme][name]}
            oninput={(e) =>
              set(`${theme}.${name}`, {
                [theme]: {
                  ...look[theme],
                  [name]: e.currentTarget.value,
                },
              })}
          />
          {label}
        </label>
        {#if problem !== undefined}<p>{problem}</p>{/if}
      {/each}
    {/each}
  </details>
</Group>
<Group label="Fonts" active={group === "fonts"}>
  {#each categories as { key, label, fallback } (key)}
    <Choice
      {label}
      name={key}
      options={fontNames}
      value={look[key] ?? fallback}
      fonts
      onchange={(font) => set(key, { [key]: font })}
    />
  {/each}
</Group>
<Group label="Background" active={group === "background"}>
  <PicturePicker
    label="Image"
    picture={background.image}
    aspect={16 / 9}
    maxWidth={1920}
    onchange={(image) => setBackground("image!", { image })}
    onremove={() => setBackground("image!", { image: undefined })}
  />
  {#if background.image === undefined}
    <Choice
      label="Shader"
      name="background"
      options={backgroundNames}
      value={background.effect === "none"
        ? "none"
        : (background.shader ?? "smoke")}
      onchange={(id) =>
        setBackground(
          "shader",
          id === "none"
            ? { effect: id }
            : { effect: "shader", shader: id },
        )}
    />
  {:else}
    <Choice
      label="Shader"
      name="background-pattern"
      options={patternNames}
      value={patternOf(background)}
      onchange={(id) => setBackground("pattern", withPattern(id))}
    />
  {/if}
  {#if background.effect !== "none"}
    <div>
      <RangeField
        label="Pixel size"
        min={2}
        max={12}
        value={background.pixelSize ?? 4}
        onchange={(pixelSize) => setBackground("pixel", { pixelSize })}
      />
      {#if background.image === undefined}
        <RangeField
          label="Speed"
          min={0}
          max={4}
          step={0.25}
          value={background.speed ?? 1}
          onchange={(speed) => setBackground("speed", { speed })}
        />
      {/if}
    </div>
  {/if}
  <p class="note">Shows beside your page on wide screens.</p>
</Group>
<Group label="Picture effect" active={group === "effect"}>
  <Choice
    label="Shader"
    name="pictures"
    options={patternNames}
    value={patternOf(pictures)}
    onchange={(id) =>
      set("pictures", {
        pictures: { ...pictures, ...withPattern(id) },
      })}
  />
  {#if pictures.effect !== "none"}
    <RangeField
      label="Pixel size"
      min={1}
      max={8}
      value={pictures.pixelSize ?? 2}
      onchange={(pixelSize) =>
        set("picturePixel", { pictures: { ...pictures, pixelSize } })}
    />
  {/if}
</Group>
<Group label="Motion" active={group === "motion"}>
  <label class="check">
    <input
      type="checkbox"
      checked={look.motion !== "off"}
      onchange={(e) =>
        set("motion", {
          motion: e.currentTarget.checked ? undefined : "off",
        })}
    />
    Start with motion on
  </label>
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
    outline-offset: var(--space-1);
  }

  .check {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-block-size: var(--touch-size);
  }

  [type="checkbox"] {
    inline-size: var(--icon-size);
    block-size: var(--icon-size);
    accent-color: var(--color-accent);
  }

  [type="color"] {
    inline-size: var(--touch-size);
    block-size: var(--touch-size);
    border: 0;
    padding: 0;
    background: none;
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
    font-size: inherit;
  }

  p {
    color: var(--color-problem);
    font-size: var(--font-note);
  }

  .note {
    color: var(--color-soft);
  }
</style>
