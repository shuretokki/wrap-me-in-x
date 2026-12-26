<script lang="ts">
  import { resolve } from "$app/paths";
  import { onMount } from "svelte";
  import { readGithubRepos } from "#boundary/github.ts";
  import type { GithubRepo } from "#boundary/github.ts";
  import PageHead from "#lib/components/PageHead.svelte";
  import { CALENDAR_FILE } from "#lib/content/calendar.ts";
  import { repositories, withStars } from "#lib/content/counts.ts";
  import Timeline from "#templates/x/Timeline.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  let repos = $state.raw<Array<GithubRepo>>();
  const site = $derived(
    repos === undefined ? data.site : withStars(data.site, repos),
  );
  const calendarPath = `${resolve("/")}${CALENDAR_FILE}`;

  onMount(() => {
    const { profile, work } = data.site;
    const { github } = profile;
    if (
      github !== undefined &&
      work.some(({ links }) => repositories(links).length > 0)
    ) {
      void readGithubRepos(github).map((page) => {
        repos = page.repos;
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
