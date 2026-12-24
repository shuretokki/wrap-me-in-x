<script lang="ts">
  import type { Look } from "../lib/content/schema";
  import type { Draft } from "./draft.svelte";
  import Group from "./Group.svelte";
  import PicturePicker from "./PicturePicker.svelte";
  import { fontNames, palettes } from "./presets";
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
  const effects = [
    ["shader", "Shader"],
    ["none", "None"],
  ] as const;

  let { draft, problems, group }: Props = $props();
  const look = $derived(draft.docs.look);
  const background = $derived(look.background ?? {});
  const effect = $derived(background.effect ?? "shader");
  const pictures = $derived(
    look.pictures ?? { effect: "shader" as const },
  );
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
    <div role="group" aria-label={label}>
      <h3>{label}</h3>
      <div class="pairs">
        {#each fontNames as [font, name] (font)}
          <label>
            <input
              class="visually-hidden"
              type="radio"
              name={key}
              checked={(look[key] ?? fallback) === font}
              onchange={() => set(key, { [key]: font })}
            />
            <span class="pair" data-font={font}>{name}</span>
          </label>
        {/each}
      </div>
    </div>
  {/each}
</Group>
<Group label="Background" active={group === "background"}>
  <PicturePicker
    label="Image"
    picture={background.image}
    aspect={16 / 9}
    maxWidth={1920}
    onchange={(image) =>
      set("image!", { background: { ...background, image } })}
    onremove={() =>
      set("image!", {
        background: { ...background, image: undefined },
      })}
  />
  <div role="group" aria-label="Background effect">
    <h3>Effect</h3>
    <div class="pairs">
      {#each effects as [id, label] (id)}
        <label>
          <input
            class="visually-hidden"
            type="radio"
            name="background"
            checked={effect === id}
            onchange={() =>
              set("backgroundEffect", {
                background: { ...background, effect: id },
              })}
          />
          <span class="pair">{label}</span>
        </label>
      {/each}
    </div>
  </div>
  {#if effect === "shader"}
    <div>
      <RangeField
        label="Pixel size"
        min={2}
        max={12}
        value={background.pixelSize ?? 4}
        onchange={(pixelSize) =>
          set("backgroundPixel", {
            background: { ...background, pixelSize },
          })}
      />
      {#if background.image === undefined}
        <RangeField
          label="Speed"
          min={0}
          max={4}
          step={0.25}
          value={background.speed ?? 1}
          onchange={(speed) =>
            set("speed", { background: { ...background, speed } })}
        />
      {/if}
    </div>
  {/if}
  <p class="note">Shows beside your page on wide screens.</p>
</Group>
<Group label="Picture effect" active={group === "effect"}>
  <div class="pairs">
    {#each effects as [id, label] (id)}
      <label>
        <input
          class="visually-hidden"
          type="radio"
          name="effect"
          checked={pictures.effect === id}
          onchange={() =>
            set("effect", { pictures: { ...pictures, effect: id } })}
        />
        <span class="pair">{label}</span>
      </label>
    {/each}
  </div>
  {#if pictures.effect === "shader"}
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
    grid-template-columns: repeat(6, minmax(var(--touch-size), 1fr));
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

  .pairs {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .pair {
    display: grid;
    place-items: center;
    min-block-size: var(--touch-size);
    padding-inline: var(--space-3);
    cursor: pointer;
  }

  .pairs :checked + .pair {
    box-shadow: var(--shadow-active);
  }

  :is(.swatches, .pairs) :focus-visible + span {
    outline: var(--focus-width) solid var(--color-accent);
    outline-offset: var(--space-1);
  }

  [data-font="pixelify"] {
    font-family: "Pixelify Sans Variable", sans-serif;
  }

  [data-font="jersey-10"] {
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
    block-size: var(--open-button-size);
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
