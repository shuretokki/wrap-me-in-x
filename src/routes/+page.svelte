<script lang="ts">
  import { onMount } from "svelte";
  import { readGithubCounts } from "../boundary/github";
  import type { GithubCounts } from "../boundary/github";
  import { withCounts } from "../lib/content/counts";
  import Timeline from "../templates/x/Timeline.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  let counts = $state.raw<GithubCounts>();
  const site = $derived(
    counts === undefined ? data : withCounts(data, counts),
  );

  onMount(() => {
    const { github } = data.profile;
    if (github !== undefined) {
      void readGithubCounts(github).map((latest) => {
        counts = latest;
      });
    }
  });
</script>

<svelte:head>
  <title>{data.profile.name} · Portfolio</title>
  <meta name="description" content={data.profile.bio} />
</svelte:head>

<Timeline {site} />
