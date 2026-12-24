<script lang="ts">
  import { contactLink } from "../lib/content/contact";
  import type { Profile } from "../lib/content/schema";
  import Choice from "./Choice.svelte";
  import Field from "./Field.svelte";
  import Glyph from "./Glyph.svelte";
  import Sample from "./Sample.svelte";

  interface Props {
    profile: Profile;
    problem: string | undefined;
    onchange: (contact: string | undefined) => void;
  }

  const kinds = {
    email: {
      text: "Email",
      glyph: "mail",
      label: "Email address",
      type: "email",
      placeholder: "you@example.com",
      hint: "Everyone who visits can see this address.",
    },
    phone: {
      text: "WhatsApp",
      glyph: "message",
      label: "Phone number",
      type: "tel",
      placeholder: "+62 812 3456 7890",
      hint: "Start with your country code, such as +62.",
    },
    link: {
      text: "Link",
      glyph: "link",
      label: "Address",
      type: "url",
      placeholder: "https://cal.com/you",
      hint: "A booking page, a form or a social page.",
    },
  } as const;
  type Kind = keyof typeof kinds;
  const names = [
    ["none", "None"],
    ["email", "Email"],
    ["phone", "WhatsApp"],
    ["link", "Link"],
  ] as const;

  let { profile, problem, onchange }: Props = $props();
  const contact = $derived(profile.contact ?? "");

  function kindOf(val: string): Kind | undefined {
    if (val === "") {
      return undefined;
    }
    if (/^https?:/.test(val)) {
      return "link";
    }
    return /^\+?[\d\s-]+$/.test(val) ? "phone" : "email";
  }

  // an empty field cannot tell which kind somebody just chose.
  let chosen = $state<Kind>();
  let written = $state("");
  // undo can bring back a value of another kind.
  const kind = $derived(contact === written ? chosen : kindOf(contact));
  const shape = $derived(kind && kinds[kind]);
  const button = $derived(
    contact === "" || problem !== undefined
      ? undefined
      : contactLink(profile).text,
  );

  function pick(next: Kind | "none") {
    const keep = next === kindOf(contact);
    chosen = next === "none" ? undefined : next;
    written = keep ? contact : "";
    if (!keep) {
      onchange(undefined);
    }
  }

  function type(val: string) {
    const digits = kind === "phone" && /^[1-9]/.test(val);
    chosen = kind;
    written = `${digits ? "+" : ""}${val}`;
    onchange(written === "" ? undefined : written);
  }
</script>

{#snippet picture(id: Kind | "none")}
  {#if id === "none"}
    <Sample kind="pattern" {id} />
  {:else}
    <Glyph name={kinds[id].glyph} />
  {/if}
{/snippet}

<Choice
  label="Contact"
  name="contact-kind"
  options={names}
  value={kind ?? "none"}
  onchange={pick}
  preview={picture}
/>
{#if shape !== undefined}
  <Field
    label={shape.label}
    name="contact"
    type={shape.type}
    placeholder={shape.placeholder}
    hint={shape.hint}
    value={contact}
    {problem}
    onchange={type}
  />
{/if}
{#if button !== undefined}
  <p>Your button says “{button}”.</p>
{/if}

<style>
  p {
    color: var(--color-soft);
    font-size: var(--font-note);
  }
</style>
