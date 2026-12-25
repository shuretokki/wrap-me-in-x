<script lang="ts">
  import { resolve } from "$app/paths";
  import { onMount } from "svelte";
  import { readGithubCounts } from "#boundary/github.ts";
  import type { GithubCounts } from "#boundary/github.ts";
  import PageHead from "#lib/components/PageHead.svelte";
  import { CALENDAR_FILE } from "#lib/content/calendar.ts";
  import { withCounts } from "#lib/content/counts.ts";
  import Timeline from "#templates/x/Timeline.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  let counts = $state.raw<GithubCounts>();
  const site = $derived(
    counts === undefined ? data.site : withCounts(data.site, counts),
  );
  const calendarPath = `${resolve("/")}${CALENDAR_FILE}`;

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
  picture={data.share}
  path="/"
  json={data.json}
/>

<Timeline {site} {calendarPath} threadHref={() => ""} />
