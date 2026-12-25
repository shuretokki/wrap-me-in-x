<script lang="ts">
  import { FOOTER_LIMITS } from "#lib/content/schema.ts";
  import type { Look, Profile } from "#lib/content/schema.ts";
  import { FOOTER_WORDS } from "#lib/content/site.ts";
  import Choice from "./Choice.svelte";
  import Field from "./Field.svelte";
  import Group from "./Group.svelte";
  import OwnEffect from "./OwnEffect.svelte";
  import PicturePicker from "./PicturePicker.svelte";
  import { layoutNames } from "./presets";
  import Sample from "./Sample.svelte";
  import Switch from "./Switch.svelte";

  interface Props {
    profile: Profile;
    effect: Look["footer"];
    active: boolean;
    onmark: () => void;
    set: (name: string, next: Partial<Profile>) => void;
    oneffect: (effect: Look["footer"]) => void;
  }

  const artNames = [
    ["default", "Default"],
    ["image", "Custom"],
    ["none", "None"],
  ] as const;

  let { profile, effect, active, onmark, set, oneffect }: Props =
    $props();
  const footer = $derived(profile.footer ?? {});

  function change(name: string, next: Profile["footer"]) {
    set(`footer.${name}`, { footer: { ...footer, ...next } });
  }
</script>

{#snippet layout(id: string)}<Sample kind="layout" {id} />{/snippet}

<Group label="Footer" {active}>
  <Switch
    label="Show footer"
    name="footer"
    checked={footer.hidden !== true}
    onfocus={onmark}
    onchange={(on) => change("hidden!", { hidden: !on })}
  />
  {#if footer.hidden !== true}
    <Choice
      label="Layout"
      name="footer-layout"
      options={layoutNames}
      value={footer.layout ?? "standard"}
      onchange={(id) => {
        change("layout!", { layout: id });
        onmark();
      }}
      preview={layout}
    />
    <Field
      label="Title"
      name="footer-title"
      maxlength={FOOTER_LIMITS.title}
      value={footer.title ?? FOOTER_WORDS.title}
      onfocus={onmark}
      onchange={(title) => change("title", { title })}
    />
    <Field
      label="Text"
      name="footer-text"
      maxlength={FOOTER_LIMITS.text}
      hint="Leave a line empty to hide it."
      value={footer.text ?? FOOTER_WORDS.text}
      onfocus={onmark}
      onchange={(text) => change("text", { text })}
    />
    <Choice
      label="Picture"
      name="footer-art"
      options={artNames}
      value={footer.art ?? "default"}
      onchange={(art) => change("art!", { art })}
    />
    {#if footer.art === "image"}
      <PicturePicker
        label="Custom picture"
        picture={footer.image}
        shapes={[
          ["Fill", 8 / 3],
          ["Whole", "whole"],
        ]}
        maxWidth={1200}
        onchange={(image) => change("image!", { image })}
      />
    {/if}
    {#if footer.art !== "none"}
      <OwnEffect
        name="footer-effect"
        value={effect}
        onchange={oneffect}
      />
    {/if}
  {/if}
</Group>
