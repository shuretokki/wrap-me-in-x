<script lang="ts">
  import { shortDay } from "../../lib/content/day";
  import type { Profile } from "../../lib/content/schema";

  interface Props {
    /** Roles in display order. */
    roles: NonNullable<Profile["experience"]>;
  }

  const SHOWN = 3;
  let { roles }: Props = $props();
  let all = $state(false);
  const shown = $derived(all ? roles : roles.slice(0, SHOWN));

  function years({ from, to }: Props["roles"][number]) {
    if (from === undefined) {
      return to === undefined ? undefined : shortDay(to);
    }
    return from === to
      ? shortDay(from)
      : `${shortDay(from)} – ${to === undefined ? "now" : shortDay(to)}`;
  }
</script>

{#if roles.length > 0}
  <section class="experience" aria-labelledby="experience-title">
    <h2 id="experience-title">Experience</h2>
    <ul>
      {#each shown as role, i (i)}
        <li>
          <span
            ><b>{role.role}</b>{#if role.place !== undefined}<span
                class="place-of">{role.place}</span
              >{/if}</span
          >
          {#if years(role) !== undefined}<span class="years"
              >{years(role)}</span
            >{/if}
        </li>
      {/each}
    </ul>
    {#if roles.length > SHOWN}
      <button
        type="button"
        aria-expanded={all}
        onclick={() => {
          all = !all;
        }}>{all ? "Show less" : `Show all ${roles.length}`}</button
      >
    {/if}
  </section>
{/if}

<style>
  .experience {
    padding: 0 var(--space-4) var(--space-4);
  }

  h2 {
    font: 600 var(--font-name-bar)/1.4 var(--font-heading);
  }

  li {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0 var(--space-4);
    padding-block: var(--space-1);
    overflow-wrap: anywhere;
  }

  .place-of {
    margin-inline-start: var(--space-2);
  }

  .place-of,
  .years {
    color: var(--color-soft);
  }

  button {
    min-block-size: var(--touch-size);
    color: var(--color-accent);
  }
</style>
