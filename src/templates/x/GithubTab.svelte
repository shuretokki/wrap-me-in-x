<script lang="ts">
  import { onMount } from "svelte";
  import { readGithubProjects } from "../../boundary/github";
  import { readGithubEvents } from "../../boundary/github-events";
  import { githubUrl } from "../../boundary/github-request";
  import {
    GITHUB_LOGIN_HEADER,
    isCalendar,
  } from "../../lib/content/calendar";
  import type { Calendar } from "../../lib/content/calendar";
  import { activityRows } from "../../lib/content/activity";
  import { shortDay } from "../../lib/content/day";
  import { chooseProjects } from "../../lib/content/projects";
  import Icon from "./Icon.svelte";
  import Contributions from "./Contributions.svelte";

  const EDIT_PAUSE_MS = 500;
  const format = (n: number) => n.toLocaleString("en");
  interface Props {
    user: string;
    names?: Array<string> | undefined;
    preview: boolean;
    calendarPath?: string | undefined;
  }

  let { user, names, preview, calendarPath }: Props = $props();
  let calendar = $state.raw<Calendar>();
  const account = $derived(githubUrl(user));
  let projects =
    $state.raw<Awaited<ReturnType<typeof readGithubProjects>>>();
  let events =
    $state.raw<Awaited<ReturnType<typeof readGithubEvents>>>();
  const failed = $derived(projects?.isErr() ?? false);
  const status = $derived(
    projects === undefined
      ? "Loading GitHub…"
      : failed
        ? "GitHub does not answer right now."
        : "",
  );

  onMount(() => {
    function read() {
      void readGithubProjects(user).then((res) => {
        projects = res;
      });
      void readGithubEvents(user).then((res) => {
        events = res;
      });
    }
    if (!preview) {
      read();
      return undefined;
    }
    const timer = setTimeout(read, EDIT_PAUSE_MS);
    return () => clearTimeout(timer);
  });

  $effect(() => {
    calendar = undefined;
    if (calendarPath === undefined) {
      return;
    }
    const controller = new AbortController();
    void fetch(calendarPath, {
      signal: controller.signal,
      headers: preview ? { [GITHUB_LOGIN_HEADER]: user } : {},
    })
      .then((res): unknown => (res.ok ? res.json() : undefined))
      .then((doc) => {
        if (!controller.signal.aborted) {
          calendar = isCalendar(doc) ? doc : undefined;
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  });
</script>

<div class="github-panel">
  {#if calendar !== undefined}
    <Contributions {calendar} />
  {/if}
  <p
    class={["soft", { "visually-hidden": status === "" }]}
    aria-live="polite"
  >
    {status}
  </p>
  {#if failed}
    <a class="account" href={account} rel="external"
      >See all on GitHub</a
    >
  {:else if projects?.isOk()}
    {const [counts, { repos, limited }] = $derived(projects.value)}
    {const total = $derived(counts.public_repos ?? repos.length)}
    <div class="summary soft">
      <span>{format(total)} public project{total === 1 ? "" : "s"}</span
      >
      <span>
        {format(counts.followers)} follower{counts.followers === 1
          ? ""
          : "s"}
      </span>
      {#if !limited}
        {const stars = $derived(
          repos.reduce((n, el) => n + el.stargazers_count, 0),
        )}
        <span>{format(stars)} total star{stars === 1 ? "" : "s"}</span>
      {/if}
      <a class="account" href={account} rel="external"
        >See all on GitHub</a
      >
    </div>
    <section aria-labelledby="github-projects">
      <h2 id="github-projects">Projects</h2>
      <ul>
        {#each chooseProjects(repos, names) as repo (repo.html_url)}
          <li>
            <a class="row project" href={repo.html_url} rel="external">
              <strong>{repo.name}</strong>
              {#if repo.description}
                <span>{repo.description}</span>
              {/if}
              <span class="meta soft">
                {#if repo.language}<span>{repo.language}</span>{/if}
                <span class="stars">
                  <Icon name="star" />
                  {format(repo.stargazers_count)}
                  star{repo.stargazers_count === 1 ? "" : "s"}
                </span>
              </span>
            </a>
          </li>
        {:else}
          <li class="empty soft">No projects to show.</li>
        {/each}
      </ul>
    </section>
    <section aria-labelledby="github-activity">
      <h2 id="github-activity">Recent activity</h2>
      {#if events === undefined}
        <p class="soft" aria-live="polite">Loading activity…</p>
      {:else if events.isErr()}
        <p class="soft" role="status">
          Activity does not load right now.
        </p>
      {:else}
        {const rows = $derived(
          activityRows(events.value, user, Date.now()),
        )}
        <ul>
          {#each rows as row (row.id)}
            <li>
              <a class="row activity" href={row.url} rel="external">
                <span
                  class={["tile", { release: row.icon === "release" }]}
                >
                  <Icon name={row.icon} />
                </span>
                <span>
                  <strong>{row.repo}</strong>
                  <time class="soft" datetime={row.date}>
                    · {shortDay(row.date.slice(0, 10))}
                  </time>
                  <span class="line">{row.text}</span>
                </span>
              </a>
            </li>
          {:else}
            <li class="empty soft">
              Nothing public in the last 30 days.
            </li>
          {/each}
        </ul>
      {/if}
    </section>
  {/if}
</div>

<style>
  .github-panel {
    padding-block-end: var(--space-6);
    overflow-wrap: anywhere;
  }

  h2 {
    padding: var(--space-4) var(--space-4) var(--space-2);
    border-block-end: var(--line-width) solid var(--color-line);
    font: 600 var(--font-name-bar)/1.4 var(--font-heading);
  }

  p,
  .summary,
  .empty {
    padding: var(--space-3) var(--space-4);
  }

  .summary,
  .meta,
  .stars {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 var(--space-3);
  }

  .summary {
    padding-block: var(--space-1);
  }

  .stars {
    gap: var(--space-1);
  }

  .soft {
    color: var(--color-soft);
  }

  .account {
    display: grid;
    align-items: center;
    justify-self: start;
    min-block-size: var(--touch-size);
    color: var(--color-accent);
  }

  .github-panel > .account {
    padding-inline: var(--space-4);
  }

  .row {
    display: grid;
    gap: var(--space-1) var(--space-3);
    padding: var(--space-3) var(--space-4);
    border-block-end: var(--line-width) solid var(--color-line);
    color: inherit;
    text-decoration: none;
  }

  .activity {
    grid-template-columns: var(--mini-avatar-size) minmax(0, 1fr);
  }

  .tile {
    display: grid;
    place-items: center;
    block-size: var(--mini-avatar-size);
    background: var(--color-raised);
    color: var(--color-accent);
    clip-path: var(--shape);
  }

  .release {
    background: var(--color-accent);
    color: var(--color-page);
  }

  time {
    white-space: nowrap;
  }

  .line {
    display: block;
  }

  .row:focus-visible strong,
  .account:focus-visible {
    text-decoration: underline;
  }

  @media (hover: hover) and (pointer: fine) {
    .row:hover strong {
      color: var(--color-accent);
    }
  }
</style>
