<script lang="ts">
  import { onMount } from "svelte";
  import { readGithubCounts } from "../boundary/github";
  import type { GithubCounts } from "../boundary/github";
  import { THEME_BOOTSTRAP } from "../boundary/preferences";
  import PageHead from "../lib/components/PageHead.svelte";
  import { CALENDAR_FILE } from "../lib/content/calendar";
  import { withCounts } from "../lib/content/counts";
  import type { Site } from "../lib/content/schema";
  import Timeline from "../templates/x/Timeline.svelte";

  interface Props {
    site: Site;
    /** Address of all pages, without a path. */
    origin: string;
    path: string;
  }

  let { site, origin, path }: Props = $props();
  let counts = $state.raw<GithubCounts>();
  const shown = $derived(
    counts === undefined ? site : withCounts(site, counts),
  );

  onMount(() => {
    const { github } = site.profile;
    if (github !== undefined) {
      void readGithubCounts(github).map((latest) => {
        counts = latest;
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
<Timeline site={shown} calendarPath={`${path}/${CALENDAR_FILE}`} />

<style>
  .skip:not(:focus) {
    position: fixed;
    clip-path: inset(50%);
    pointer-events: none;
  }
</style>
