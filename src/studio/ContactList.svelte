<script lang="ts">
  import { contactKind, contactLinks } from "../lib/content/contact";
  import { contactSchema, MAX_CONTACTS } from "../lib/content/schema";
  import type { Profile } from "../lib/content/schema";
  import AddRow from "./AddRow.svelte";
  import EditRow from "./EditRow.svelte";
  import Field from "./Field.svelte";

  interface Props {
    profile: Profile;
    onchange: (name: string, contact: Profile["contact"]) => void;
  }

  const kinds = {
    email: {
      start: "",
      add: "Email",
      label: "Email",
      type: "email",
      placeholder: "you@example.com",
      problem: "Use a full email address.",
    },
    phone: {
      start: "+",
      add: "WhatsApp",
      label: "WhatsApp",
      type: "tel",
      placeholder: "62 812 3456 7890",
      problem: "Start with your country code, such as 62.",
    },
    link: {
      start: "https://",
      add: "Link",
      label: "Link",
      type: "url",
      placeholder: "cal.com/you",
      problem: "Use a full address.",
    },
  } as const;

  let { profile, onchange }: Props = $props();
  const contacts = $derived([profile.contact ?? []].flat());

  // our main link can be half typed.
  const main = $derived(
    URL.canParse(profile.url)
      ? contactLinks(profile)[0]?.text
      : undefined,
  );

  function save(name: string, next: Array<string>) {
    onchange(name, next.length === 0 ? undefined : next);
  }

  /** Accept a pasted value with or without its usual start. */
  function type(
    i: number,
    start: (typeof kinds)[keyof typeof kinds]["start"],
    val: string,
  ) {
    const digits = val.replaceAll(/[^\d\s-]/g, "");
    const rest = val.replace(/^https?:\/\//i, "");
    const bare = { "": val, "+": digits, "https://": rest }[start];
    save(
      `contact.${i}`,
      contacts.map((el, k) => (k === i ? `${start}${bare}` : el)),
    );
  }
</script>

<div role="group" aria-label="Contact">
  <h3>Contact</h3>
  {#each contacts as val, i (i)}
    {const kind = $derived(kinds[contactKind(val)])}
    {const good = $derived(contactSchema.safeParse(val).success)}
    <EditRow
      single
      remove={`Remove contact ${i + 1}`}
      onremove={() =>
        save(
          "contact!",
          contacts.filter((_, k) => k !== i),
        )}
    >
      <Field
        label={kind.label}
        name={`contact-${i}`}
        type={kind.type === "url" ? "text" : kind.type}
        inputmode={kind.type}
        placeholder={kind.placeholder}
        prefix={kind.start === "" ? undefined : kind.start}
        value={val.slice(kind.start.length)}
        problem={good ? undefined : kind.problem}
        onchange={(next) => type(i, kind.start, next)}
      />
    </EditRow>
  {/each}
  {#if contacts.length < MAX_CONTACTS}
    <div class="add">
      {#each Object.values(kinds) as { add, start } (add)}
        <AddRow
          text={add}
          onadd={() => save("contact!", [...contacts, start])}
        />
      {/each}
    </div>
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

  .add {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-5);
  }

  h3,
  p {
    margin: 0;
    color: var(--color-soft);
    font-size: var(--font-note);
  }
</style>
