<script lang="ts">
  import { onMount } from "svelte";
  import { resolve } from "$app/paths";
  import { readGithubCounts } from "../boundary/github";
  import type { GithubCounts } from "../boundary/github";
  import PageHead from "../lib/components/PageHead.svelte";
  import { CALENDAR_FILE } from "../lib/content/calendar";
  import { withCounts } from "../lib/content/counts";
  import Timeline from "../templates/x/Timeline.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  let counts = $state.raw<GithubCounts>();
  const site = $derived(
    counts === undefined ? data.site : withCounts(data.site, counts),
  );
  const calendarPath = $derived(
    data.hasCalendar ? `${resolve("/")}${CALENDAR_FILE}` : undefined,
  );

  onMount(() => {
    const { github } = data.site.profile;
    if (github !== undefined) {
      void readGithubCounts(github).map((latest) => {
        counts = latest;
      });
    }
  });
</script>

<PageHead
  site={data.site}
  origin={data.origin}
  title={`${data.site.profile.name} · Portfolio`}
  description={data.site.profile.bio}
  path="/"
/>

<Timeline {site} {calendarPath} />
