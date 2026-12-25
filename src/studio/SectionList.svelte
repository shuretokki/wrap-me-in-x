<script lang="ts">
  import type { Work } from "#lib/content/schema.ts";
  import type { SiteDocuments } from "#lib/content/site.ts";
  import { isBlank } from "./blank";
  import Glyph from "./Glyph.svelte";
  import type { Section, Tab } from "./groups";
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
    <li>
      <button
        type="button"
        aria-label={name}
        aria-describedby={`settings-value-${id}`}
        data-settings-section={id}
        onclick={() => onchoose(id)}
      >
        <span class="lead">
          {#if tab === "Profile" && id === "pictures" && !isBlank(avatar)}
            <img src={avatar.src} alt="" />
          {:else if icon === undefined}
            <LookSample {id} look={docs.look} />
          {:else}
            <Glyph name={icon} />
          {/if}
        </span>
        <span class="words">
          <strong>{name}</strong>
          <small id={`settings-value-${id}`}>
            {values?.[id] ?? summaries[id]}
          </small>
        </span>
        <span class="go"><Glyph name="chevron" /></span>
      </button>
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

  button {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    inline-size: 100%;
    min-block-size: var(--frame-section-row-height);
    padding-block: var(--space-2);
    text-align: start;
  }

  .lead {
    display: grid;
    flex: none;
    place-items: center;
    overflow: clip;
    inline-size: var(--tile-height);
    block-size: var(--tile-height);
    border-radius: var(--space-4);
    background: var(--color-raised);
  }

  img {
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }

  .words {
    flex: 1;
    min-inline-size: 0;
  }

  strong {
    font-weight: 600;
  }

  small {
    display: block;
    overflow: hidden;
    color: var(--color-soft);
    font-size: var(--font-note);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .go {
    --glyph-size: var(--small-glyph-size);

    display: grid;
    color: var(--color-soft);
    rotate: -90deg;
  }
</style>
