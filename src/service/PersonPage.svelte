<script lang="ts">
  import { onMount } from "svelte";
  import { readGithubSnapshot } from "#boundary/github-snapshot.ts";
  import type { GithubSnapshot } from "#boundary/github-snapshot.ts";
  import { THEME_BOOTSTRAP } from "#boundary/preferences.ts";
  import PageHead from "#lib/components/PageHead.svelte";
  import { CALENDAR_FILE } from "#lib/content/calendar.ts";
  import { withStars } from "#lib/content/counts.ts";
  import type { Site } from "#lib/content/schema.ts";
  import { threadSlug } from "#service/thread-address.ts";
  import Thread from "#templates/x/Thread.svelte";
  import Timeline from "#templates/x/Timeline.svelte";

  interface Props {
    site: Site;
    /** Address of all pages, without a path. */
    origin: string;
    appOrigin?: string;
    path: string;
    post?: Site["work"][number];
    picture?: Site["profile"]["banner"] | undefined;
    json?: string;
  }

  let { site, origin, appOrigin, path, post, picture, json }: Props =
    $props();
  let snapshot = $state.raw<GithubSnapshot | null>();
  let loaded = $state(false);
  const reportLink = $derived(
    appOrigin === undefined
      ? undefined
      : `${appOrigin}/report?page=${encodeURIComponent(path.slice(1))}`,
  );
  const shown = $derived.by(() => {
    if (snapshot === undefined || snapshot === null) {
      return site;
    }
    return withStars(site, snapshot.projects.repos);
  });

  onMount(() => {
    if (post === undefined && site.profile.github !== undefined) {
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

<a class="skip" href="#content">Skip to content</a>
{#if post === undefined}
  <PageHead
    {site}
    {origin}
    {path}
    {picture}
    {json}
    title={`${site.profile.name} · Portfolio`}
    description={site.profile.bio}
  />
  <Timeline
    site={shown}
    {snapshot}
    {loaded}
    hosted
    threadHref={(row) => `${origin}${path}/${threadSlug(row)}`}
  />
{:else}
  <Thread
    {site}
    {post}
    {origin}
    {picture}
    path={`${path}/${threadSlug(post)}`}
    back={`${origin}${path}`}
  />
{/if}
{#if reportLink !== undefined}
  <div class="report">
    <a href={reportLink} rel="nofollow external">Report this page</a>
  </div>
{/if}

<style>
  .skip:not(:focus) {
    position: fixed;
    clip-path: inset(50%);
    pointer-events: none;
  }

  .report {
    display: grid;
    justify-items: center;
    max-inline-size: var(--space-profile-width);
    margin-inline: auto;
    padding-block-end: var(--space-10);
    background: var(--color-page);
  }

  .report a {
    display: grid;
    min-block-size: var(--touch-size);
    align-content: center;
    padding-inline: var(--space-3);
    color: var(--color-ink);
    font-size: var(--font-note);
  }
</style>
