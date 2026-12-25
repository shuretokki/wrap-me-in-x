<script lang="ts">
  import type { Work } from "#lib/content/schema.ts";
  import AddRow from "./AddRow.svelte";
  import EditRow from "./EditRow.svelte";
  import Field from "./Field.svelte";
  import { put } from "./put";

  interface Props {
    credits: Work["credits"];
    problem: (name: string) => string | undefined;
    onchange: (name: string, credits: Work["credits"]) => void;
  }

  let { credits, problem, onchange }: Props = $props();
  const MAX_CREDITS = 8;
  const roles = [
    "Client",
    "Role",
    "With",
    "Tools",
    "Materials",
    "Published in",
  ];
</script>

<datalist id="credit-names">
  {#each roles as role (role)}<option value={role}></option>{/each}
</datalist>
{#each credits as credit, i (i)}
  <EditRow
    remove={`Remove credit ${i + 1}`}
    onremove={() =>
      onchange(
        "credits!",
        credits.filter((_, k) => k !== i),
      )}
  >
    <Field
      label="What"
      name={`credit-${i}`}
      list="credit-names"
      placeholder="Role"
      value={credit.label}
      problem={problem(`credits.${i}.label`)}
      onchange={(label) =>
        onchange(`credits.${i}.label`, put(credits, i, { label }))}
    />
    <Field
      label="Who or which"
      name={`credit-value-${i}`}
      placeholder="Art direction"
      value={credit.value}
      problem={problem(`credits.${i}.value`)}
      onchange={(value) =>
        onchange(`credits.${i}.value`, put(credits, i, { value }))}
    />
  </EditRow>
{/each}
{#if credits.length < MAX_CREDITS}
  <AddRow
    text="Add credit"
    onadd={() =>
      onchange("credits!", [
        ...credits,
        { label: roles[credits.length] ?? "Role", value: "" },
      ])}
  />
{/if}
