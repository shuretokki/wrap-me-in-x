<script lang="ts">
  import type { IconName, IconSet } from "#lib/icons/names.ts";
  import Icon from "#templates/x/Icon.svelte";

  let { set }: { set: IconSet } = $props();
  const names: Array<IconName> = ["pin", "github", "calendar"];
</script>

<span class="icons">
  {#each names as name (name)}
    <Icon {name} {set} />
  {/each}
</span>

<style>
  .icons {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    block-size: 100%;
  }
</style>
