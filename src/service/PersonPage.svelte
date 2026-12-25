<script lang="ts">
  import { onMount } from "svelte";
  import { readGithubSnapshot } from "#boundary/github-snapshot.ts";
  import type { GithubSnapshot } from "#boundary/github-snapshot.ts";
  import { githubCounts } from "#boundary/github.ts";
  import { THEME_BOOTSTRAP } from "#boundary/preferences.ts";
  import PageHead from "#lib/components/PageHead.svelte";
  import { CALENDAR_FILE } from "#lib/content/calendar.ts";
  import { withCounts } from "#lib/content/counts.ts";
  import type { Site } from "#lib/content/schema.ts";
  import Timeline from "#templates/x/Timeline.svelte";

  interface Props {
    site: Site;
    /** Address of all pages, without a path. */
    origin: string;
    path: string;
  }

  let { site, origin, path }: Props = $props();
  let snapshot = $state.raw<GithubSnapshot | null>();
  let loaded = $state(false);
  const shown = $derived.by(() => {
    if (snapshot === undefined || snapshot === null) {
      return site;
    }
    const { counts, projects } = snapshot;
    return withCounts(site, githubCounts(counts, projects.repos));
  });

  onMount(() => {
    if (site.profile.github !== undefined) {
      const url = `${path}/${CALENDAR_FILE}`;
      void readGithubSnapshot(url).then((doc) => {
        snapshot = doc;
        loaded = true;
      });
    }
  });
</script>

<svelte:head>
  <svelte:element this={"script"}>{THEME_BOOTSTRAP}</svelte:element>
</svelte:head>

<PageHead
  {site}
  {origin}
  {path}
  title={`${site.profile.name} · Portfolio`}
  description={site.profile.bio}
/>

<a class="skip" href="#content">Skip to content</a>
<Timeline site={shown} {snapshot} {loaded} hosted />

<style>
  .skip:not(:focus) {
    position: fixed;
    clip-path: inset(50%);
    pointer-events: none;
  }
</style>
