<script lang="ts">
  import { tick } from "svelte";
  import { contactKind, contactLinks } from "#lib/content/contact.ts";
  import { contactSchema, MAX_CONTACTS } from "#lib/content/schema.ts";
  import type { Profile } from "#lib/content/schema.ts";
  import AddMenu from "./AddMenu.svelte";
  import EditRow from "./EditRow.svelte";
  import Field from "./Field.svelte";
  import PhoneField from "./PhoneField.svelte";

  interface Props {
    profile: Profile;
    onchange: (name: string, contact: Profile["contact"]) => void;
  }

  const kinds = {
    email: {
      label: "Email",
      type: "email",
      prefix: undefined,
      placeholder: "you@example.com",
      problem: "Use a full email address.",
    },
    link: {
      label: "Link",
      type: "text",
      prefix: "https://",
      placeholder: "cal.com/you",
      problem: "Use a full address.",
    },
  } as const;
  const options = [
    { id: "", text: "Email", glyph: "mail" },
    { id: "+", text: "WhatsApp", glyph: "whatsapp" },
    { id: "https://", text: "Link", glyph: "link" },
  ] as const;

  let { profile, onchange }: Props = $props();
  const contacts = $derived([profile.contact ?? []].flat());

  // a first link can be half typed.
  const main = $derived(
    URL.canParse(profile.links?.[0]?.url ?? "")
      ? contactLinks(profile)[0]?.text
      : undefined,
  );

  function save(name: string, next: Array<string>) {
    onchange(name, next.length === 0 ? undefined : next);
  }

  const put = (i: number, val: string) =>
    save(
      `contact.${i}`,
      contacts.map((el, k) => (k === i ? val : el)),
    );

  /** Accept a pasted address with or without its start. */
  function type(i: number, prefix: string | undefined, val: string) {
    put(
      i,
      prefix === undefined
        ? val
        : `${prefix}${val.replace(/^https?:\/\//i, "")}`,
    );
  }
</script>

<div role="group" aria-label="Contact">
  <h3>Contact</h3>
  {#each contacts as val, i (i)}
    {const kind = $derived(contactKind(val))}
    <EditRow
      single
      remove={`Remove contact ${i + 1}`}
      onremove={() =>
        save(
          "contact!",
          contacts.filter((_, k) => k !== i),
        )}
    >
      {#if kind === "phone"}
        <PhoneField
          name={`contact-${i}`}
          value={val}
          onchange={(next) => put(i, next)}
        />
      {:else}
        {const {
          label,
          type: input,
          prefix,
          ...rest
        } = $derived(kinds[kind])}
        <Field
          {label}
          name={`contact-${i}`}
          type={input}
          inputmode={kind === "link" ? "url" : "email"}
          {prefix}
          placeholder={rest.placeholder}
          value={val.slice(prefix?.length ?? 0)}
          problem={contactSchema.safeParse(val).success
            ? undefined
            : rest.problem}
          onchange={(next) => type(i, prefix, next)}
        />
      {/if}
    </EditRow>
  {/each}
  {#if contacts.length < MAX_CONTACTS}
    <AddMenu
      label="Add contact"
      {options}
      onadd={async (start) => {
        const at = contacts.length;
        save("contact!", [...contacts, start]);
        await tick();
        document
          .querySelector<HTMLElement>(`[data-field="contact-${at}"]`)
          ?.focus();
      }}
    />
  {/if}
  {#if contacts.length > 0}
    <p>Each one gets a button in your footer.</p>
  {:else if main !== undefined}
    <p>Your button says “{main}”.</p>
  {/if}
</div>

<style>
  div {
    display: grid;
    gap: var(--space-2);
  }

  h3,
  p {
    margin: 0;
    color: var(--color-soft);
    font-size: var(--font-note);
  }
</style>
