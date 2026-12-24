<script lang="ts" module>
  // our studio is an app of its own at this address.
  const STUDIO = "/studio/";
</script>

<script lang="ts">
  import KeyLink from "../templates/x/KeyLink.svelte";

  let { large = false }: { large?: boolean } = $props();
</script>

<div class={{ large }}>
  <KeyLink href={STUDIO} text="Make your page" />
</div>

<style>
  .large {
    --touch-size: var(--start-height);
    --font-action: var(--font-lead);
    --space-5: var(--space-7);
  }
</style>
