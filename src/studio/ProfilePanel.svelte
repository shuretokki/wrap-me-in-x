<script lang="ts">
  import type { Profile } from "../lib/content/schema";
  import { FOOTER_LIMITS } from "../lib/content/schema";
  import { FOOTER_WORDS } from "../lib/content/site";
  import type { Draft } from "./draft.svelte";
  import Choice from "./Choice.svelte";
  import Field from "./Field.svelte";
  import Group from "./Group.svelte";
  import type { Part } from "./messages";
  import PicturePicker from "./PicturePicker.svelte";
  import { layoutNames } from "./presets";

  interface Props {
    draft: Draft;
    problems: Map<string, string>;
    group: string;
    onmark: (part: Part) => void;
  }

  const artNames = [
    ["default", "Default"],
    ["image", "Your own"],
    ["none", "None"],
  ] as const;
  const choices = [
    ["following", "Following"],
    ["followers", "Followers"],
    ["stars", "GitHub stars on your work"],
    ["posts", "Number of posts"],
  ] as const;
  const DEFAULT_NUMBERS: NonNullable<Profile["numbers"]> = [
    "following",
    "followers",
  ];
  const text = [
    { name: "name", label: "Name" },
    { name: "handle", label: "Handle" },
    { name: "bio", label: "Bio", long: true },
  ] as const;
  const details = [
    { name: "location", label: "Location" },
    { name: "url", label: "Main link", type: "url" },
    { name: "since", label: "Since" },
  ] as const;

  let { draft, problems, group, onmark }: Props = $props();
  const profile = $derived(draft.docs.profile);
  const numbers = $derived(profile.numbers ?? DEFAULT_NUMBERS);

  const action = $derived(profile.action ?? {});
  const footer = $derived(profile.footer ?? {});
  const contactHint = $derived(
    profile.contact?.includes("@") === true
      ? "Everyone who visits can see this address."
      : "Optional. An email, a number such as +62 812…, or a link.",
  );

  function set(name: string, next: Partial<Profile>) {
    draft.change(`profile.${name}`, {
      profile: { ...profile, ...next },
    });
  }

  function setAction(name: string, next: Profile["action"]) {
    set(`action.${name}`, { action: { ...action, ...next } });
  }

  function setFooter(name: string, next: Profile["footer"]) {
    set(`footer.${name}`, { footer: { ...footer, ...next } });
  }

  function toggle(name: (typeof choices)[number][0], on: boolean) {
    const rest = numbers.filter((el) => el !== name);
    set("numbers!", { numbers: on ? [...rest, name] : rest });
  }
</script>

{#snippet fields(list: typeof text | typeof details)}
  {#each list as { name, label, ...rest } (name)}
    <Field
      {label}
      {name}
      {...rest}
      value={profile[name]}
      problem={problems.get(`profile.${name}`)}
      onfocus={() => onmark(name)}
      onchange={(val) => set(name, { [name]: val })}
    />
  {/each}
{/snippet}

<Group label="Text" active={group === "text"}>
  {@render fields(text)}
</Group>
<Group label="Pictures" active={group === "pictures"}>
  <div class="pair">
    <PicturePicker
      label="Profile picture"
      name="avatar"
      picture={profile.avatar}
      shapes={[["Cut", 1]]}
      maxWidth={400}
      onfocus={() => onmark("avatar")}
      onchange={(avatar) => set("avatar!", { avatar })}
    />
    <PicturePicker
      label="Banner"
      name="banner"
      picture={profile.banner}
      shapes={[["Cut", 3]]}
      maxWidth={1500}
      onfocus={() => onmark("banner")}
      onchange={(banner) => set("banner!", { banner })}
    />
  </div>
</Group>
<Group label="Details" active={group === "details"}>
  {@render fields(details)}
  <Field
    label="Contact"
    name="contact"
    value={profile.contact ?? ""}
    hint={contactHint}
    problem={problems.get("profile.contact")}
    onchange={(val) =>
      set("contact", { contact: val === "" ? undefined : val })}
  />
  <div role="group" aria-label="Numbers to show">
    <h3>Numbers to show</h3>
    {#each choices as [name, label] (name)}
      <label>
        <input
          type="checkbox"
          data-field={name === "following" ? "numbers" : undefined}
          checked={numbers.includes(name)}
          onchange={(e) => toggle(name, e.currentTarget.checked)}
        />
        {label}
      </label>
    {/each}
  </div>
  <Field
    label="GitHub user name"
    name="github"
    value={profile.github ?? ""}
    hint="Optional. Keeps these numbers up to date."
    problem={problems.get("profile.github")}
    onchange={(val) =>
      set("github", { github: val === "" ? undefined : val })}
  />
</Group>
<Group label="Button" active={group === "action"}>
  <label>
    <input
      type="checkbox"
      data-field="action"
      onfocus={() => onmark("action")}
      checked={action.hidden !== true}
      onchange={(e) =>
        // a hidden field must not hold a mistake nobody can see.
        setAction("hidden!", {
          hidden: !e.currentTarget.checked,
          url: problems.has("profile.action.url")
            ? undefined
            : action.url,
        })}
    />
    Show a main button
  </label>
  {#if action.hidden !== true}
    <Field
      label="Text"
      name="action-text"
      maxlength={16}
      placeholder="Follow"
      value={action.text ?? ""}
      onfocus={() => onmark("action")}
      onchange={(val) => setAction("text", { text: val || undefined })}
    />
    <Field
      label="Link"
      name="action-url"
      type="url"
      placeholder={profile.url}
      hint="Empty uses your main link."
      value={action.url ?? ""}
      problem={problems.get("profile.action.url")}
      onfocus={() => onmark("action")}
      onchange={(val) => setAction("url", { url: val || undefined })}
    />
  {/if}
</Group>

<Group label="Footer" active={group === "footer"}>
  <label>
    <input
      type="checkbox"
      data-field="footer"
      onfocus={() => onmark("footer")}
      checked={footer.hidden !== true}
      onchange={(e) =>
        setFooter("hidden!", { hidden: !e.currentTarget.checked })}
    />
    Show a footer
  </label>
  {#if footer.hidden !== true}
    <Field
      label="Title"
      name="footer-title"
      maxlength={FOOTER_LIMITS.title}
      value={footer.title ?? FOOTER_WORDS.title}
      hint="Leave a line empty to hide it."
      onfocus={() => onmark("footer")}
      onchange={(title) => setFooter("title", { title })}
    />
    <Field
      label="Line below"
      name="footer-text"
      maxlength={FOOTER_LIMITS.text}
      value={footer.text ?? FOOTER_WORDS.text}
      onfocus={() => onmark("footer")}
      onchange={(text) => setFooter("text", { text })}
    />
    <Choice
      label="Layout"
      name="footer-layout"
      options={layoutNames}
      value={footer.layout ?? "standard"}
      onchange={(layout) => setFooter("layout!", { layout })}
    />
    <Choice
      label="Picture"
      name="footer-art"
      options={artNames}
      value={footer.art ?? "default"}
      onchange={(art) => setFooter("art!", { art })}
    />
    {#if footer.art === "image"}
      <PicturePicker
        label="Footer picture"
        picture={footer.image}
        shapes={[["Whole", "whole"]]}
        maxWidth={1200}
        onchange={(image) => setFooter("image!", { image })}
      />
    {/if}
  {/if}
</Group>

<style>
  h3 {
    color: var(--color-soft);
    margin: 0;
    font-size: inherit;
  }

  .pair {
    display: grid;
    gap: var(--space-5);
  }

  label {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-block-size: var(--touch-size);
  }

  input {
    inline-size: var(--icon-size);
    block-size: var(--icon-size);
    accent-color: var(--color-accent);
  }
</style>
