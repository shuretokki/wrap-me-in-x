<script lang="ts" module>
  // our studio is an app of its own at this address.
  const STUDIO = "/studio/";
</script>

<script lang="ts">
  import Pill from "./Pill.svelte";

  let { large = false }: { large?: boolean } = $props();
</script>

<Pill href={STUDIO} text="Make your page" {large} />
