<script lang="ts">
  import type { Look } from "../lib/content/schema";
  import type { Draft } from "./draft.svelte";
  import Choice from "./Choice.svelte";
  import ColoursGroup from "./ColoursGroup.svelte";
  import Group from "./Group.svelte";
  import PicturePicker from "./PicturePicker.svelte";
  import {
    backgroundNames,
    buttonColours,
    fontNames,
    fontPairs,
    patternNames,
    shapeNames,
    showNames,
  } from "./presets";
  import RangeField from "./RangeField.svelte";

  interface Props {
    draft: Draft;
    problems: Map<string, string>;
    group: string;
  }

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
  const pairs = fontPairs.map(({ headingFont, bodyFont }) => {
    const [head, body] = [headingFont, bodyFont].map(
      (id) => fontNames.find(([key]) => key === id)?.[1],
    );
    const text = head === body ? head : `${head} + ${body}`;
    return [headingFont, text ?? headingFont, headingFont] as const;
  });
  const pair = $derived(
    look.buttonFont === undefined
      ? fontPairs.find(
          (el) =>
            el.headingFont === (look.headingFont ?? "pixelify") &&
            el.bodyFont === (look.bodyFont ?? "atkinson"),
        )?.headingFont
      : undefined,
  );

  function set(name: string, next: Partial<Look>) {
    draft.change(`look.${name}`, { look: { ...look, ...next } });
  }

  function setBackground(name: string, next: Look["background"]) {
    set(`background.${name}`, {
      background: { ...background, ...next },
    });
  }

  const shader = $derived(background.shader ?? "smoke");
  const moving = $derived(
    background.image === undefined
      ? background.effect !== "none"
      : background.overlay === true,
  );

  function move(id: (typeof backgroundNames)[number][0]) {
    const chosen = id === "none" ? {} : { shader: id };
    const on = id !== "none";
    setBackground(
      "shader",
      background.image === undefined
        ? { ...chosen, effect: on ? "shader" : "none" }
        : { ...chosen, overlay: on },
    );
  }

  function setPictures(name: string, next: Look["pictures"]) {
    set(`pictures.${name}`, { pictures: { ...pictures, ...next } });
  }

  const patternOf = (own: NonNullable<Look["pictures"]>) =>
    own.effect === "none" ? "none" : (own.pattern ?? "squares");

  function withPattern(id: (typeof patternNames)[number][0]) {
    return id === "none"
      ? { effect: id }
      : { effect: "shader" as const, pattern: id };
  }
</script>

<ColoursGroup {look} {problems} {set} active={group === "colours"} />
<Group label="Fonts" active={group === "fonts"}>
  <Choice
    label="Headings and text"
    name="pair"
    options={pairs}
    value={pair}
    onchange={(id) =>
      set("pair!", {
        ...fontPairs.find((el) => el.headingFont === id),
        buttonFont: undefined,
      })}
  />
  <details>
    <summary>Choose each font</summary>
    <div class="each">
      {#each categories as { key, label, fallback } (key)}
        <Choice
          {label}
          name={key}
          options={fontNames}
          value={look[key] ?? fallback}
          onchange={(font) => set(key, { [key]: font })}
        />
      {/each}
    </div>
  </details>
</Group>
<Group label="Background" active={group === "background"}>
  <PicturePicker
    label="Image"
    picture={background.image}
    shapes={[["Wide", 16 / 9]]}
    maxWidth={1920}
    onchange={(image) =>
      setBackground(
        "image!",
        background.image === undefined
          ? {
              image,
              effect: "none",
              shader: moving ? shader : undefined,
            }
          : { image },
      )}
    onremove={() =>
      setBackground("image!", {
        image: undefined,
        effect: background.shader === undefined ? "none" : "shader",
        overlay: undefined,
      })}
  />
  {#if background.image !== undefined}
    <Choice
      label="Draw this image with"
      name="background-pattern"
      options={patternNames}
      value={patternOf(background)}
      onchange={(id) => setBackground("pattern", withPattern(id))}
    />
  {/if}
  <Choice
    label={background.image === undefined
      ? "Moving shader"
      : "Moving shader over this image"}
    name="background"
    options={backgroundNames}
    value={moving ? shader : "none"}
    onchange={move}
  />
  <div>
    <RangeField
      label="Strength"
      min={10}
      max={100}
      step={5}
      value={(background.strength ?? 1) * 100}
      onchange={(val) =>
        setBackground("strength", { strength: val / 100 })}
    />
    {#if moving || background.effect === "shader"}
      <RangeField
        label="Pixel size"
        min={2}
        max={12}
        value={background.pixelSize ?? 4}
        onchange={(pixelSize) => setBackground("pixel", { pixelSize })}
      />
    {/if}
    {#if moving}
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
  <p class="note">Shows beside your page on wide screens.</p>
</Group>
<Group label="Pictures" active={group === "effect"}>
  <Choice
    label="Shader"
    name="pictures"
    options={patternNames}
    value={patternOf(pictures)}
    onchange={(id) => setPictures("pattern", withPattern(id))}
  />
  {#if pictures.effect !== "none"}
    <RangeField
      label="Pixel size"
      min={1}
      max={8}
      value={pictures.pixelSize ?? 2}
      onchange={(pixelSize) => setPictures("pixel", { pixelSize })}
    />
    <Choice
      label="Show first"
      name="shows"
      options={showNames}
      value={pictures.shows ?? "shader"}
      onchange={(shows) => setPictures("shows", { shows })}
    />
    <label class="check">
      <input
        type="checkbox"
        checked={pictures.tap !== false}
        onchange={(e) =>
          setPictures("tap", { tap: e.currentTarget.checked })}
      />
      Tap a picture to switch between both
    </label>
  {/if}
</Group>
<Group label="Buttons" active={group === "buttons"}>
  <Choice
    label="Shape"
    name="button-shape"
    options={shapeNames}
    value={look.buttons?.shape ?? "notched"}
    onchange={(shape) =>
      set("shape", { buttons: { ...look.buttons, shape } })}
  />
  <Choice
    label="Colour"
    name="button-colour"
    options={buttonColours}
    value={look.buttons?.color ?? "text"}
    onchange={(color) =>
      set("buttonColour", { buttons: { ...look.buttons, color } })}
  />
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

  summary {
    min-block-size: var(--touch-size);
    align-content: center;
    font-weight: 600;
    cursor: pointer;
  }

  .each {
    display: grid;
    gap: var(--space-4);
  }

  .note {
    color: var(--color-soft);
    font-size: var(--font-note);
  }
</style>
