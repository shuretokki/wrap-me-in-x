<script lang="ts">
  import type { Look } from "#lib/content/schema.ts";
  import { DEFAULT_SHADER } from "#lib/content/site.ts";
  import { DEFAULT_ICONS } from "#lib/icons/names.ts";
  import type { IconSet } from "#lib/icons/names.ts";
  import { shapeOf } from "#lib/look/shape.ts";
  import Icon from "#templates/x/Icon.svelte";
  import Choice from "./Choice.svelte";
  import ColoursGroup from "./ColoursGroup.svelte";
  import type { Draft } from "./draft.svelte";
  import Group from "./Group.svelte";
  import PicturePicker from "./PicturePicker.svelte";
  import {
    backgroundNames,
    buttonColours,
    fontNames,
    fontPairs,
    iconNames,
    patternNames,
    shapeNames,
    showNames,
  } from "./presets";
  import RangeField from "./RangeField.svelte";
  import Sample from "./Sample.svelte";
  import Switch from "./Switch.svelte";

  interface Props {
    draft: Draft;
    problems: Map<string, string>;
    group: string;
  }

  let { draft, problems, group }: Props = $props();
  const look = $derived(draft.docs.look);
  const bars: Array<[NonNullable<Look["topBar"]>, string]> = [
    ["name", "Name"],
    ["tabs", "Tabs only"],
  ];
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
  // a pair goes by its heading font, which people notice first.
  const pairs = fontPairs.map(({ headingFont }) => {
    const known = fontNames.find(([id]) => id === headingFont);
    return [headingFont, known?.[1] ?? headingFont] as const;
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

  const shader = $derived(background.shader ?? DEFAULT_SHADER);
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

{#snippet font(id: string)}<Sample kind="font" {id} />{/snippet}
{#snippet pattern(id: string)}<Sample kind="pattern" {id} />{/snippet}
{#snippet shape(id: string)}<Sample kind="shape" {id} />{/snippet}
{#snippet colour(id: string)}<Sample kind="color" {id} />{/snippet}
{#snippet icons(id: IconSet)}
  <span class="icons">
    {#each ["pin", "github", "calendar"] as const as name (name)}
      <Icon {name} set={id} />
    {/each}
  </span>
{/snippet}
{#snippet scene(id: string)}<Sample kind="scene" {id} />{/snippet}

<ColoursGroup {look} {problems} {set} active={group === "colours"} />
<Group label="Fonts" active={group === "fonts"}>
  <Choice
    label="Font"
    name="pair"
    preview={font}
    options={pairs}
    value={pair}
    onchange={(id) =>
      set("pair!", {
        ...fontPairs.find((el) => el.headingFont === id),
        buttonFont: undefined,
      })}
  />
  <details>
    <summary>Custom fonts</summary>
    <div class="each">
      {#each categories as { key, label, fallback } (key)}
        <Choice
          {label}
          name={key}
          preview={font}
          options={fontNames}
          value={look[key] ?? fallback}
          onchange={(font) => set(key, { [key]: font })}
        />
      {/each}
    </div>
  </details>
</Group>
<Group label="Shape" active={group === "shape"}>
  <Choice
    label="Buttons, menus and pictures"
    name="shape"
    preview={shape}
    options={shapeNames}
    value={shapeOf(look)}
    onchange={(shape) =>
      set("shape", {
        shape,
        buttons: { ...look.buttons, shape: undefined },
      })}
  />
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
      label="Image shader"
      name="background-pattern"
      preview={pattern}
      options={patternNames}
      value={patternOf(background)}
      onchange={(id) => setBackground("pattern", withPattern(id))}
    />
  {/if}
  <Choice
    label="Moving shader"
    preview={scene}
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
<Group label="Picture effect" active={group === "effect"}>
  <Choice
    label="Shader"
    name="pictures"
    preview={pattern}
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
      label="Start with"
      name="shows"
      options={showNames}
      value={pictures.shows ?? "shader"}
      onchange={(shows) => setPictures("shows", { shows })}
    />
    <Switch
      label="Tap to switch"
      checked={pictures.tap !== false}
      onchange={(tap) => setPictures("tap", { tap })}
    />
  {/if}
</Group>
<Group label="Icons" active={group === "icons"}>
  <Choice
    label="Style"
    name="icons"
    preview={icons}
    options={iconNames}
    value={look.icons ?? DEFAULT_ICONS}
    onchange={(id) => set("icons!", { icons: id })}
  />
</Group>
<Group label="Buttons" active={group === "buttons"}>
  <Choice
    label="Colour"
    name="button-colour"
    preview={colour}
    options={buttonColours}
    value={look.buttons?.color ?? "text"}
    onchange={(color) =>
      set("buttonColour", { buttons: { ...look.buttons, color } })}
  />
</Group>
<Group label="Page" active={group === "layout"}>
  <Choice
    label="Top bar"
    name="top-bar"
    options={bars}
    value={look.topBar ?? "name"}
    onchange={(topBar) => set("topBar", { topBar })}
  />
  {#if problems.has("look.topBar")}
    <p class="note" role="status">{problems.get("look.topBar")}</p>
  {/if}
</Group>
<Group label="Motion" active={group === "motion"}>
  <Switch
    label="Start with motion"
    checked={look.motion !== "off"}
    onchange={(on) => set("motion", { motion: on ? undefined : "off" })}
  />
</Group>

<style>
  .icons {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    block-size: 100%;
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
