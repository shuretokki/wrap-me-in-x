<script lang="ts">
  import "#studio/theme.css";
  import { reportKinds } from "#boundary/api-contract.ts";

  let { data, form } = $props();
  const fields = [
    "address",
    "kind",
    "details",
    "name",
    "email",
    "accurate",
  ] as const;
  type Field = (typeof fields)[number];
  const errors: Partial<Record<Field, string | undefined>> | undefined =
    $derived(form?.errors);
  const values = $derived(form?.values);
  const first = $derived(fields.find((field) => errors?.[field]));
  const focus = (field: string) => ({ autofocus: first === field });
</script>

<svelte:head>
  <title>Report a page · Wrap me in X</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<main class="studio">
  <h1>Report a page</h1>
  {#if form?.sent}
    <div class="answer" role="status">
      <h2>Thank you. We got your report.</h2>
      {#if form.hasEmail}
        <p>
          We look at every report and write to you with our decision.
        </p>
      {/if}
    </div>
  {:else}
    {#if form?.limited}
      <div class="answer" role="alert">
        <p>We already have many reports. Please try again tomorrow.</p>
        {#if data.contact}
          <p>
            Contact us at
            <a href={`mailto:${data.contact}`}>{data.contact}</a>.
          </p>
        {/if}
      </div>
    {:else if form?.problem}
      <p role="alert">{form.problem}</p>
    {/if}
    <form method="POST" novalidate>
      {@render field("address", "Address of the page", "text")}
      <fieldset
        role="radiogroup"
        aria-required="true"
        aria-invalid={errors?.kind ? true : undefined}
        aria-describedby={errors?.kind && "kind-error"}
      >
        <legend>What is wrong?</legend>
        {#each Object.entries(reportKinds) as [kind, label], i (kind)}
          <label class="choice">
            <input
              type="radio"
              name="kind"
              value={kind}
              checked={values?.kind === kind}
              required
              {...i === 0 ? focus("kind") : {}}
            />
            {label}
          </label>
        {/each}
        {@render problem("kind")}
      </fieldset>
      <div class="field">
        <label for="details">Tell us more</label>
        <p class="hint" id="details-hint">
          Say what you see, where on the page, and why it is a problem.
        </p>
        <textarea
          id="details"
          name="details"
          value={values?.details ?? ""}
          required
          minlength="20"
          maxlength="2000"
          rows="5"
          aria-invalid={errors?.details ? true : undefined}
          aria-describedby={errors?.details
            ? "details-hint details-error"
            : "details-hint"}
          {...focus("details")}></textarea>
        {@render problem("details")}
      </div>
      <p class="hint">
        Name and email are optional for reports of sexual abuse of
        children.
      </p>
      {@render field("name", "Your name", "text")}
      {@render field("email", "Your email", "email")}
      <div>
        <label class="choice">
          <input
            type="checkbox"
            name="accurate"
            checked={values?.accurate === "on"}
            required
            aria-invalid={errors?.accurate ? true : undefined}
            aria-describedby={errors?.accurate && "accurate-error"}
            {...focus("accurate")}
          />
          To the best of my knowledge, this report is accurate and complete.
        </label>
        {@render problem("accurate")}
      </div>
      <button class="slim" type="submit">Send report</button>
    </form>
  {/if}
</main>

{#snippet field(
  name: "address" | "name" | "email",
  label: string,
  type: string,
)}
  <div class="field">
    <label for={name}>{label}</label>
    <input
      id={name}
      {name}
      {type}
      autocomplete={name === "address" ? "off" : name}
      value={values?.[name] ?? (name === "address" ? data.address : "")}
      required={name === "address"}
      aria-invalid={errors?.[name] ? true : undefined}
      aria-describedby={[
        name === "email" ? "email-hint" : "",
        errors?.[name] ? `${name}-error` : "",
      ]
        .filter(Boolean)
        .join(" ") || undefined}
      {...focus(name)}
    />
    {@render problem(name)}
    {#if name === "email"}
      <p class="hint" id="email-hint">
        We use it only to answer this report.
      </p>
    {/if}
  </div>
{/snippet}

{#snippet problem(name: Field)}
  {#if errors?.[name]}
    <p class="problem" id={`${name}-error`}>{errors[name]}</p>
  {/if}
{/snippet}

<style>
  main {
    display: grid;
    gap: var(--space-4);
    max-inline-size: var(--space-profile-width);
    margin-inline: auto;
    padding: var(--space-6) var(--space-4) var(--space-10);
    overflow-wrap: anywhere;
  }

  h1 {
    font-size: var(--font-profile);
  }

  h2 {
    font-size: var(--font-group);
  }

  form,
  .answer {
    display: grid;
    gap: var(--space-4);
  }

  .field {
    display: grid;
    gap: var(--space-1);
  }

  fieldset {
    min-inline-size: 0;
    margin: 0;
    border: 0;
    padding: 0;
  }

  .choice {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-block-size: var(--touch-size);
  }

  .field :is(input, textarea) {
    min-block-size: var(--touch-size);
    border: var(--line-width) solid var(--color-soft);
    border-radius: var(--space-2);
    padding: var(--space-2);
    background: var(--color-raised);
    color: var(--color-ink);
    font: inherit;
    font-size: var(--font-interface);
  }

  [aria-invalid="true"] {
    border-color: var(--color-problem);
  }

  textarea {
    resize: block;
  }

  button {
    --fill: var(--color-ink);

    justify-self: start;
    color: var(--color-page);
  }

  .hint {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  .problem {
    color: var(--color-problem);
  }

  a {
    color: var(--color-accent);
  }
</style>
