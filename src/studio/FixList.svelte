<script lang="ts">
  import type { SiteDocuments } from "#lib/content/site.ts";
  import Button from "./Button.svelte";
  import Glyph from "./Glyph.svelte";
  import { tabs } from "./groups";
  import ListRow from "./ListRow.svelte";
  import Sheet from "./Sheet.svelte";
  import { spotOf } from "./spots";
  import type { Spot } from "./spots";

  interface Props {
    /** What is wrong, by its place in a draft. */
    problems: Map<string, string>;
    docs: SiteDocuments;
    onfix: (spot: Spot) => void;
  }

  let { problems, docs, onfix }: Props = $props();
  let sheet: ReturnType<typeof Sheet>;
  const rows = $derived(
    [...problems].map(([key, text]) => {
      const spot = spotOf(key, docs);
      const tab = tabs.find(({ id }) => id === spot.tab);
      const section = tab?.sections.find(({ id }) => id === spot.group);
      return { key, text, spot, icon: section?.icon ?? tab?.icon };
    }),
  );
</script>

<div class="trigger">
  <Button slim onclick={(e) => sheet.show(e.currentTarget)}>
    <span class="count">{problems.size} to fix</span>
    <span class="arrow"><Glyph name="chevron" /></span>
  </Button>
</div>
<Sheet
  bind:this={sheet}
  title={problems.size === 1
    ? "One thing to fix"
    : `${problems.size} things to fix`}
>
  <ul>
    {#each rows as { key, text, spot, icon } (key)}
      <li>
        <ListRow
          name={spot.label}
          note={text}
          icon={icon ?? "alert"}
          opens
          button={{
            onclick: () => {
              sheet.close();
              onfix(spot);
            },
          }}
        />
      </li>
    {/each}
  </ul>
  <p>Visitors keep seeing your last published page.</p>
</Sheet>

<style>
  .trigger {
    --button-padding: var(--space-2);
  }

  .count {
    color: var(--color-problem);
  }

  .arrow {
    display: flex;
  }

  @media (width < 22.5em) {
    .trigger {
      --button-padding: var(--space-1);
    }
  }

  p {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  li + li {
    border-block-start: var(--line-width) solid var(--color-line);
  }

  @media (width < 56.25em) {
    .arrow {
      display: none;
    }
  }
</style>
