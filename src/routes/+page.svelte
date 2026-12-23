<script lang="ts">
  import Timeline from "../templates/x/Timeline.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<svelte:head>
  <title>{data.profile.name} · Portfolio</title>
  <meta name="description" content={data.profile.bio} />
</svelte:head>

<Timeline site={data} />
