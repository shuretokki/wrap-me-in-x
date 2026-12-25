<script lang="ts">
  import { MAX_EXPERIENCE } from "#lib/content/schema.ts";
  import type { Profile } from "#lib/content/schema.ts";
  import AddRow from "./AddRow.svelte";
  import DateField from "./DateField.svelte";
  import EditRow from "./EditRow.svelte";
  import Field from "./Field.svelte";
  import { filled } from "./filled";
  import Group from "./Group.svelte";
  import { put } from "./put";

  type Roles = NonNullable<Profile["experience"]>;
  interface Props {
    roles: Roles;
    problems: Map<string, string>;
    active: boolean;
    onmark: () => void;
    onchange: (name: string, roles: Roles | undefined) => void;
  }

  let { roles, problems, active, onmark, onchange }: Props = $props();

  function change(
    name: string,
    i: number,
    next: Partial<Roles[number]>,
  ) {
    onchange(`experience.${i}.${name}`, put(roles, i, next));
  }
</script>

<Group label="Experience" {active}>
  {#each roles as role, i (i)}
    {const problem = (name: string) =>
      problems.get(`profile.experience.${i}.${name}`)}
    <EditRow
      remove={`Remove role ${i + 1}`}
      onremove={() => {
        const rest = roles.filter((_, k) => k !== i);
        onchange("experience!", rest.length === 0 ? undefined : rest);
      }}
    >
      <Field
        label="Role"
        name={`role-${i}`}
        placeholder="Designer"
        value={role.role}
        problem={problem("role")}
        onfocus={onmark}
        onchange={(val) => change("role", i, { role: val })}
      />
      <Field
        label="Place"
        name={`role-place-${i}`}
        placeholder="Optional"
        value={role.place ?? ""}
        onfocus={onmark}
        onchange={(val) => change("place", i, { place: filled(val) })}
      />
      <DateField
        label="From"
        name={`role-from-${i}`}
        empty="Add"
        value={role.from ?? ""}
        problem={problem("from")}
        onchange={(from) => change("from!", i, { from })}
      />
      <DateField
        label="Until"
        name={`role-to-${i}`}
        empty="Now"
        value={role.to ?? ""}
        problem={problem("to")}
        onchange={(to) => change("to!", i, { to })}
      />
    </EditRow>
  {/each}
  {#if roles.length < MAX_EXPERIENCE}
    <AddRow
      text="Add role"
      onadd={() =>
        onchange("experience!", [
          {
            role: "",
            place: undefined,
            from: undefined,
            to: undefined,
          },
          ...roles,
        ])}
    />
  {/if}
</Group>
