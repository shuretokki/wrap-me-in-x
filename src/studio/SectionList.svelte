<script lang="ts">
  import type { Work } from "#lib/content/schema.ts";
  import type { SiteDocuments } from "#lib/content/site.ts";
  import { isBlank } from "./blank";
  import type { Section, Tab } from "./groups";
  import ListRow from "./ListRow.svelte";
  import LookSample from "./LookSample.svelte";
  import { sectionSummaries } from "./section-values";

  let {
    tab,
    sections,
    docs,
    post,
    values,
    onchoose,
  }: {
    tab: Tab;
    sections: Array<Section>;
    docs: SiteDocuments;
    post?: Work | undefined;
    values?: Partial<Record<Section["id"], string>>;
    onchoose: (id: Section["id"]) => void;
  } = $props();

  const avatar = $derived(docs.profile.avatar);
  const summaries = $derived(sectionSummaries(tab, docs, post));
</script>

<ul aria-label={`${tab} sections`}>
  {#each sections as { id, name, icon } (id)}
    {#snippet lead()}
      {#if icon === undefined}
        <LookSample {id} look={docs.look} />
      {:else}
        <img src={avatar.src} alt="" />
      {/if}
    {/snippet}
    <li>
      <ListRow
        {name}
        note={values?.[id] ?? summaries[id] ?? ""}
        {icon}
        lead={icon === undefined ||
        (tab === "Profile" && id === "pictures" && !isBlank(avatar))
          ? lead
          : undefined}
        opens
        button={{
          "data-settings-section": id,
          onclick: () => onchoose(id),
        }}
      />
    </li>
  {/each}
</ul>

<style>
  ul {
    animation: enter-list var(--motion-quick) var(--ease-settle);
  }

  @keyframes enter-list {
    from {
      transform: translateX(calc(-1 * var(--space-3)));
    }
  }

  @media (prefers-reduced-motion: reduce) {
    ul {
      animation: none;
    }
  }

  li + li {
    border-block-start: var(--line-width) solid var(--color-line);
  }
</style>
