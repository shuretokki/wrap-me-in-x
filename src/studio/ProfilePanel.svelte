<script lang="ts">
  import { BIO_LIMIT } from "../lib/content/schema";
  import type { Look, Profile } from "../lib/content/schema";
  import type { Draft } from "./draft.svelte";
  import { isKnownSite, siteName } from "../lib/content/site-name";
  import ContactList from "./ContactList.svelte";
  import CvField from "./CvField.svelte";
  import ExperienceGroup from "./ExperienceGroup.svelte";
  import Field from "./Field.svelte";
  import { filled } from "./filled";
  import FooterGroup from "./FooterGroup.svelte";
  import Group from "./Group.svelte";
  import type { Part } from "./messages";
  import LinkList from "./LinkList.svelte";
  import LocationField from "./LocationField.svelte";
  import OwnEffect from "./OwnEffect.svelte";
  import PicturePicker from "./PicturePicker.svelte";
  import Switch from "./Switch.svelte";

  interface Props {
    draft: Draft;
    problems: Map<string, string>;
    group: string;
    onmark: (part: Part) => void;
  }

  const choices = [
    ["following", "Following"],
    ["followers", "Followers"],
    ["stars", "GitHub stars"],
    ["posts", "Posts"],
  ] as const;
  const MAX_LINKS = 8;
  const DEFAULT_NUMBERS: NonNullable<Profile["numbers"]> = [
    "following",
    "followers",
  ];
  const text = [
    { name: "name", label: "Name" },
    { name: "handle", label: "Handle", prefix: "@" },
    {
      name: "bio",
      label: "Bio",
      long: true,
      maxlength: BIO_LIMIT,
    },
  ] as const;
  const details = [
    { name: "url", label: "Main link", type: "url" },
  ] as const;

  let { draft, problems, group, onmark }: Props = $props();
  const profile = $derived(draft.docs.profile);
  const numbers = $derived(profile.numbers ?? DEFAULT_NUMBERS);

  const action = $derived(profile.action ?? {});

  function set(name: string, next: Partial<Profile>) {
    draft.change(`profile.${name}`, {
      profile: { ...profile, ...next },
    });
  }

  function setAction(name: string, next: Profile["action"]) {
    set(`action.${name}`, { action: { ...action, ...next } });
  }

  function setLook(
    name: "banner" | "avatar" | "footer",
    effect: Look["banner"],
  ) {
    draft.change(`look.${name}!`, {
      look: { ...draft.docs.look, [name]: effect },
    });
  }

  /** Accept a pasted address where a user name belongs. */
  const userName = (val: string) =>
    val.replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, "");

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
    <div class="one">
      <PicturePicker
        label="Profile picture"
        name="avatar"
        picture={profile.avatar}
        shapes={[["Cut", 1]]}
        maxWidth={400}
        onfocus={() => onmark("avatar")}
        onchange={(avatar) => set("avatar!", { avatar })}
      />
      <OwnEffect
        name="avatar-effect"
        value={draft.docs.look.avatar}
        onchange={(effect) => setLook("avatar", effect)}
      />
    </div>
    <div class="one">
      <PicturePicker
        label="Banner"
        name="banner"
        picture={profile.banner}
        shapes={[["Cut", 3]]}
        maxWidth={1500}
        onfocus={() => onmark("banner")}
        onchange={(banner) => set("banner!", { banner })}
      />
      <OwnEffect
        name="banner-effect"
        value={draft.docs.look.banner}
        onchange={(effect) => setLook("banner", effect)}
      />
    </div>
  </div>
</Group>
<Group label="Details" active={group === "details"}>
  <LocationField
    value={profile.location ?? ""}
    onfocus={() => onmark("location")}
    onchange={(location) => set("location", { location })}
  />
  {@render fields(details)}
  <Field
    label="Since"
    name="since"
    placeholder="Here since 2020"
    hint="Optional. Leave it empty to hide it."
    value={profile.since ?? ""}
    onfocus={() => onmark("since")}
    onchange={(val) => set("since", { since: filled(val) })}
  />
  <div role="group" aria-label="Links">
    <h3>Links</h3>
    <LinkList
      links={profile.links ?? []}
      max={MAX_LINKS}
      name="social"
      guess={siteName}
      asksText={({ url, label }) =>
        label !== undefined || !isKnownSite(url)}
      problem={(name) => problems.get(`profile.${name}`)}
      onchange={(name, links) => set(name, { links })}
    />
  </div>
  <CvField
    cv={profile.cv}
    {problems}
    onchange={(name, cv) => set(name, { cv })}
  />
  <ContactList
    {profile}
    onchange={(name, contact) => set(name, { contact })}
  />
  <div role="group" aria-label="Numbers">
    <h3>Numbers</h3>
    {#each choices as [name, label] (name)}
      <Switch
        {label}
        name={name === "following" ? "numbers" : undefined}
        checked={numbers.includes(name)}
        onchange={(on) => toggle(name, on)}
      />
    {/each}
  </div>
  <Field
    label="GitHub"
    name="github"
    prefix="github.com/"
    placeholder="you"
    value={profile.github ?? ""}
    hint="Keeps these numbers up to date."
    problem={problems.get("profile.github")}
    onchange={(val) =>
      set("github", { github: userName(val) || undefined })}
  />
</Group>
<ExperienceGroup
  roles={profile.experience ?? []}
  {problems}
  active={group === "experience"}
  onmark={() => onmark("experience")}
  onchange={(name, experience) => set(name, { experience })}
/>
<Group label="Button" active={group === "action"}>
  <Switch
    label="Show button"
    name="action"
    checked={action.hidden !== true}
    onfocus={() => onmark("action")}
    onchange={(on) =>
      // a hidden field must not hold a mistake nobody can see.
      setAction("hidden!", {
        hidden: !on,
        url: problems.has("profile.action.url")
          ? undefined
          : action.url,
      })}
  />
  {#if action.hidden !== true}
    <Field
      label="Text"
      name="action-text"
      maxlength={16}
      placeholder="Follow"
      value={action.text ?? ""}
      onfocus={() => onmark("action")}
      onchange={(val) => setAction("text", { text: filled(val) })}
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

<FooterGroup
  {profile}
  {set}
  effect={draft.docs.look.footer}
  active={group === "footer"}
  onmark={() => onmark("footer")}
  oneffect={(effect) => setLook("footer", effect)}
/>

<style>
  h3 {
    margin: 0;
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  .pair {
    display: grid;
    gap: var(--space-6);
  }

  .one {
    display: grid;
    gap: var(--space-4);
  }
</style>
