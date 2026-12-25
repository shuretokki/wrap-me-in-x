<script lang="ts">
  import { ok } from "neverthrow";
  import { readGithubProjects } from "../../boundary/github";
  import { readGithubEvents } from "../../boundary/github-events";
  import { githubUrl } from "../../boundary/github-request";
  import {
    OWNER_GITHUB_PATH,
    readFolderCalendar,
    readOwnerGithub,
  } from "../../boundary/github-snapshot";
  import type { GithubSnapshot } from "../../boundary/github-snapshot";
  import type { GithubCalendar } from "../../lib/content/calendar";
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
    hosted: boolean;
    snapshot?: GithubSnapshot | null | undefined;
    loaded?: boolean;
  }

  let {
    user,
    names,
    preview,
    calendarPath,
    hosted,
    snapshot,
    loaded,
  }: Props = $props();
  let folderCalendar = $state.raw<GithubCalendar>();
  let owner = $state.raw<GithubSnapshot | null>();
  let ownerLoaded = $state(false);
  let folderProjects =
    $state.raw<Awaited<ReturnType<typeof readGithubProjects>>>();
  let folderEvents =
    $state.raw<Awaited<ReturnType<typeof readGithubEvents>>>();
  const remote = $derived(hosted || calendarPath === OWNER_GITHUB_PATH);
  const doc = $derived(hosted ? snapshot : owner);
  const ready = $derived(hosted ? loaded : ownerLoaded);
  const calendar = $derived(
    remote ? doc?.calendar : folderCalendar?.calendar,
  );
  const login = $derived(
    (remote ? doc?.login : folderCalendar?.login) ?? user,
  );
  const account = $derived(githubUrl(login));
  const failed = $derived(
    !remote && (folderProjects?.isErr() ?? false),
  );
  const projects = $derived.by(() => {
    if (remote) {
      return doc ?? undefined;
    }
    if (folderProjects?.isOk() === true) {
      const [counts, projects] = folderProjects.value;
      return { counts, projects };
    }
    return undefined;
  });
  const events = $derived(doc ? ok(doc.events) : folderEvents);
  const status = $derived(
    remote && ready && doc === null
      ? "GitHub is not connected right now."
      : (remote && ready && doc === undefined) || failed
        ? "GitHub does not answer right now."
        : projects === undefined
          ? "Loading GitHub…"
          : "",
  );

  $effect(() => {
    if (hosted) {
      return;
    }
    const ctl = new AbortController();
    const { signal } = ctl;
    const path = calendarPath;
    const name = user;
    const local = preview;
    folderCalendar = undefined;
    folderProjects = undefined;
    folderEvents = undefined;
    owner = undefined;
    ownerLoaded = false;

    async function read() {
      if (path === OWNER_GITHUB_PATH) {
        const doc = await readOwnerGithub(name);
        if (!signal.aborted) {
          owner = doc;
          ownerLoaded = true;
        }
        return;
      }
      const graph =
        path === undefined ? undefined : await readFolderCalendar(path);
      if (signal.aborted) {
        return;
      }
      const who = graph?.login ?? name;
      folderCalendar = graph;
      void readGithubProjects(who).then((res) => {
        if (!signal.aborted) {
          folderProjects = res;
        }
      });
      void readGithubEvents(who).then((res) => {
        if (!signal.aborted) {
          folderEvents = res;
        }
      });
    }

    const timer = setTimeout(
      () => void read(),
      local ? EDIT_PAUSE_MS : 0,
    );
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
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
  {:else if projects !== undefined}
    {const { counts, projects: page } = $derived(projects)}
    {const { repos, limited } = $derived(page)}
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
          activityRows(events.value, login, Date.now()),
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
