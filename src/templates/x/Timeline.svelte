<script lang="ts">
  import { onMount } from "svelte";
  import NameBar from "./NameBar.svelte";
  import InkPicture from "../../lib/components/InkPicture.svelte";
  import Ending from "./Ending.svelte";
  import Post from "./Post.svelte";
  import ProfileHeader from "./ProfileHeader.svelte";
  import Tabs from "./Tabs.svelte";
  import Viewer from "./Viewer.svelte";
  import {
    calm,
    watchMovementPreference,
  } from "../../lib/motion";
  import { smoothWheel } from "../../lib/scroll";
  import type { Site } from "../../lib/content/schema";

  let { site }: { site: Site } = $props();
  let media = $state(false);
  let arrived = $state(false);
  let fits = $state(true);
  let follows = $state(false);
  const count = $derived(
    `${site.projects.length} ${media ? "picture" : "project"}${site.projects.length === 1 ? "" : "s"}`,
  );
  const travels = $derived(
    site.topBar === "name" && !$calm && follows && fits,
  );
  let viewed = $state<number>();
  let tabs: ReturnType<typeof Tabs>;
  let viewer: ReturnType<typeof Viewer>;
  const posts: Array<ReturnType<typeof Post>> = [];
  const date = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

  onMount(() => watchMovementPreference(site.startsPaused));
  onMount(smoothWheel);
  onMount(() => {
    follows = CSS.supports("animation-timeline: scroll()");
  });

  function attachClouds(el: HTMLCanvasElement) {
    let active = true;
    let detach: (() => void) | void;
    void import("../../lib/ink/clouds").then(({ clouds }) => {
      if (active) {
        detach = clouds(el);
      }
    });
    return () => {
      active = false;
      detach?.();
    };
  }
</script>

{#if site.background === "clouds"}
  <canvas class="clouds" aria-hidden="true" {@attach attachClouds}
  ></canvas>
{/if}
<main class="timeline">
  <p class="visually-hidden" aria-live="polite">{count}</p>
  {#if site.topBar === "name"}
    <NameBar
      name={site.profile.name}
      avatar={site.profile.avatar.src}
      {count}
      still={!travels}
      {arrived}
    />
  {/if}
  <ProfileHeader
    profile={site.profile}
    {count}
    {travels}
    onfit={(single) => {
      fits = single;
    }}
    onarrive={(gone) => {
      arrived = gone;
    }}
  />
  <Tabs
    topBar={site.topBar}
    avatar={site.profile.avatar.src}
    bind:this={tabs}
    {media}
    onselect={(view) => {
      media = view;
    }}
  >
    <div class={{ grid: media }}>
      {#each site.projects as project, idx (project.url)}
        <Post
          bind:this={posts[idx]}
          {project}
          author={site.profile}
          first={idx === 0}
          {media}
          viewed={viewed === idx}
          onopen={() => viewer.open(idx)}
        />
      {/each}
    </div>
    <Ending profile={site.profile} />
  </Tabs>
</main>

<Viewer
  bind:this={viewer}
  bind:idx={viewed}
  length={site.projects.length}
  name={(idx) => site.projects[idx]?.name ?? ""}
  thumbnail={(idx) => posts[idx]?.pictureButton()}
  title={(idx) => posts[idx]?.title()}
  ceiling={() => tabs.bottom()}
>
  {#snippet picture(idx, onready)}
    {const project = $derived(site.projects[idx])}
    {#if project !== undefined}
      {#key project.url}
        <InkPicture
          picture={project.picture}
          toggle={`Show ${project.name} in full colour`}
          eager
          {onready}
        />
      {/key}
    {/if}
  {/snippet}
  {#snippet details(idx)}
    {const project = $derived(site.projects[idx])}
    {#if project !== undefined}
      <div class="details">
        <p>{project.text}</p>
        <ul>
          <li>
            <a href={project.url} rel="external"
              >See it on GitHub</a
            >
          </li>
          {#if project.link}
            <li>
              <a href={project.link.url} rel="external"
                >{project.link.label}</a
              >
            </li>
          {/if}
          <li>Made with {project.madeWith}</li>
          <li>
            Updated <time datetime={project.date}>
              {date.format(new Date(project.date))}
            </time>
          </li>
        </ul>
      </div>
    {/if}
  {/snippet}
</Viewer>

<style>
  .clouds {
    position: fixed;
    inset: 0;
    display: block;
    inline-size: 100%;
    block-size: 100%;
    color: var(--color-cloud-ink);
    background-color: var(--color-page);
    image-rendering: pixelated;
    pointer-events: none;
    opacity: 0;
    transition: opacity var(--motion-reveal) ease-in-out;
  }

  .clouds:global([data-drawn]) {
    opacity: 1;
  }

  .timeline {
    position: relative;
    inline-size: min(100%, var(--space-profile-width));
    min-block-size: 100svh;
    margin-inline: auto;
    border-inline: var(--line-width) solid var(--color-line);
    background: var(--color-page);
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-1);
    padding: var(--space-1);
  }

  .details p {
    max-inline-size: var(--view-text-width);
    margin-block-start: var(--space-1);
    font-size: var(--font-body);
  }

  .details ul {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-5);
    margin-block-start: var(--space-2);
    color: var(--color-soft);
  }

  .details a {
    color: var(--color-lapis);
    overflow-wrap: anywhere;
  }

  @media (width < 40em) {
    .clouds {
      display: none;
    }

    .timeline {
      border-inline: 0;
    }
  }
</style>
