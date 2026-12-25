<script lang="ts">
  import { onMount } from "svelte";
  import { readGithubProjects } from "../../boundary/github";
  import { readGithubEvents } from "../../boundary/github-events";
  import { githubAccountUrl } from "../../boundary/github-request";
  import { activityRows } from "../../lib/content/activity";
  import { shortDay } from "../../lib/content/day";
  import { chooseProjects } from "../../lib/content/projects";
  import Icon from "./Icon.svelte";

  const EDIT_PAUSE_MS = 500;
  const format = (n: number) => n.toLocaleString("en");
  interface Props {
    user: string;
    names?: Array<string> | undefined;
    preview: boolean;
  }

  let { user, names, preview }: Props = $props();
  const account = $derived(githubAccountUrl(user));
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
</script>

<div class="github-panel">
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
            <a class="project" href={repo.html_url} rel="external">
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
          <li class="soft">No projects to show.</li>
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
            <li class="activity">
              {#if row.url === undefined}
                <strong>{row.repo}</strong>
                <p>{row.text}</p>
                <time datetime={row.date}>
                  {shortDay(row.date.slice(0, 10))}
                </time>
              {:else}
                <a class="release shaped" href={row.url} rel="external">
                  <Icon name="github" />
                  <span>
                    <strong>{row.repo}</strong>
                    <span class="line">{row.text}</span>
                    <time datetime={row.date}>
                      {shortDay(row.date.slice(0, 10))}
                    </time>
                  </span>
                </a>
              {/if}
            </li>
          {:else}
            <li class="soft">Nothing public in the last 30 days.</li>
          {/each}
        </ul>
      {/if}
    </section>
  {/if}
</div>

<style>
  .github-panel {
    display: grid;
    gap: var(--space-4);
    padding: var(--space-3) var(--space-4) var(--space-6);
    overflow-wrap: anywhere;
  }

  h2 {
    font: 600 var(--font-name-bar)/1.4 var(--font-heading);
  }

  .summary,
  .meta,
  .stars {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 var(--space-3);
  }

  .stars {
    gap: var(--space-1);
  }

  .soft,
  time {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  .account {
    display: grid;
    align-items: center;
    justify-self: start;
    min-block-size: var(--touch-size);
    color: var(--color-accent);
  }

  :is(.project, .release) {
    color: inherit;
    text-decoration: none;
  }

  .project {
    display: grid;
    gap: var(--space-1);
    min-block-size: var(--touch-size);
    padding-block: var(--space-2);
    border-block-end: var(--line-width) solid var(--color-line);
  }

  .activity {
    padding-block: var(--space-2);
  }

  .release {
    display: flex;
    align-items: start;
    gap: var(--space-2);
    min-block-size: var(--touch-size);
    padding: var(--space-3);
    background: var(--color-raised);
  }

  time,
  .line {
    display: block;
  }

  :is(.project, .release):focus-visible strong,
  .account:focus-visible {
    text-decoration: underline;
  }

  @media (hover: hover) and (pointer: fine) {
    :is(.project, .release):hover strong {
      color: var(--color-accent);
    }
  }
</style>
