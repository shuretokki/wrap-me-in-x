<script lang="ts">
  import { FOOTER_LIMITS } from "../lib/content/schema";
  import type { Look, Profile } from "../lib/content/schema";
  import { FOOTER_WORDS } from "../lib/content/site";
  import { siteName } from "../lib/content/site-name";
  import Choice from "./Choice.svelte";
  import Field from "./Field.svelte";
  import { filled } from "./filled";
  import Group from "./Group.svelte";
  import LinkList from "./LinkList.svelte";
  import OwnEffect from "./OwnEffect.svelte";
  import PicturePicker from "./PicturePicker.svelte";
  import { layoutNames } from "./presets";
  import Sample from "./Sample.svelte";
  import Switch from "./Switch.svelte";

  interface Props {
    profile: Profile;
    effect: Look["footer"];
    problems: Map<string, string>;
    active: boolean;
    onmark: () => void;
    set: (name: string, next: Partial<Profile>) => void;
    oneffect: (effect: Look["footer"]) => void;
  }

  const MAX_LINKS = 8;
  const artNames = [
    ["default", "Default"],
    ["image", "Custom"],
    ["none", "None"],
  ] as const;
  const styleNames = [
    ["plain", "Plain"],
    ["band", "Colour band"],
  ] as const;

  let {
    profile,
    effect,
    problems,
    active,
    onmark,
    set,
    oneffect,
  }: Props = $props();
  const footer = $derived(profile.footer ?? {});

  function show(on: boolean) {
    // a hidden field must not hold a mistake nobody can see.
    const links = profile.links?.filter(
      (_, i) => !problems.has(`profile.links.${i}.url`),
    );
    set("footer.hidden!", {
      footer: { ...footer, hidden: !on },
      links,
    });
  }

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
    onchange={show}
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
    {#if footer.layout === "big"}
      <Field
        label="Big text"
        name="footer-word"
        maxlength={24}
        placeholder={profile.name}
        value={footer.word ?? ""}
        onfocus={onmark}
        onchange={(val) => change("word", { word: filled(val) })}
      />
      <Choice
        label="Style"
        name="footer-style"
        options={styleNames}
        value={footer.style ?? "plain"}
        onchange={(style) => change("style!", { style })}
      />
    {/if}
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
        shapes={[["Whole", "whole"]]}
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
    <h3>Links</h3>
    <LinkList
      links={profile.links ?? []}
      max={MAX_LINKS}
      name="social"
      guess={siteName}
      problem={(name) => problems.get(`profile.${name}`)}
      onchange={(name, links) => set(name, { links })}
    />
  {/if}
</Group>

<style>
  h3 {
    margin: 0;
    color: var(--color-soft);
    font-size: var(--font-note);
  }
</style>
