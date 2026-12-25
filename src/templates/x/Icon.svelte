<script lang="ts" module>
  import { ICON_NAMES } from "../../lib/icons/names";
  import type { IconName, IconSet } from "../../lib/icons/names";

  const isIcon = (name: string): name is IconName =>
    ICON_NAMES.some((el) => el === name);

  /**
   * Find an icon that fits a site.
   *
   * @param site - Name of a site, such as "Instagram".
   * @returns Its own icon, or one for any link that leads away.
   */
  export function siteIcon(site: string): IconName {
    const name = site.toLowerCase();
    return isIcon(name) ? name : "external";
  }
</script>

<script lang="ts">
  import packs from "virtual:icons";
  import { getIconSet } from "../../lib/icons/style";

  interface Props {
    name: IconName;
    /** Shows one set, whatever an owner chose. */
    set?: IconSet;
  }

  let { name, set }: Props = $props();
  const chosen = getIconSet();
  // a published page holds one set, which then serves every icon.
  const pack = $derived(
    packs[set ?? chosen()] ?? Object.values(packs)[0],
  );
  const icon = $derived(pack?.[name]);
</script>

{#if icon !== undefined}
  <svg
    aria-hidden="true"
    width="24"
    height="24"
    viewBox={`0 0 ${icon.size} ${icon.size}`}
  >
    {#each icon.shapes as { tag, attrs }, i (i)}
      <svelte:element
        this={tag}
        xmlns="http://www.w3.org/2000/svg"
        {...attrs}
      />
    {/each}
  </svg>
{/if}

<style>
  svg {
    display: block;
    flex: none;
    inline-size: var(--icon-size);
    block-size: var(--icon-size);
    fill: currentcolor;
  }
</style>
