<script lang="ts">
  import { err, ok } from "neverthrow";
  import { githubUrl } from "#boundary/github-request.ts";
  import { readOwnerGithub } from "#boundary/github-snapshot.ts";
  import { readGithubRepos } from "#boundary/github.ts";
  import type { GithubRepo } from "#boundary/github.ts";
  import { repositories } from "#lib/content/counts.ts";
  import { ownGithub } from "#lib/content/github.ts";
  import { MAX_GITHUB_PROJECTS } from "#lib/content/projects.ts";
  import type { Profile, Work } from "#lib/content/schema.ts";
  import { MAX_POSTS } from "#lib/content/work-fields.ts";
  import type { Draft } from "./draft.svelte";
  import Glyph from "./Glyph.svelte";
  import Group from "./Group.svelte";
  import RepoList from "./RepoList.svelte";
  import Switch from "./Switch.svelte";

  interface Props {
    draft: Draft;
    hosted: boolean;
    login: string | undefined;
    unavailable: boolean;
    signIn: (() => Promise<void>) | undefined;
    problems: Map<string, string>;
    group: string;
    onimport: () => void;
  }

  let {
    draft,
    hosted,
    login,
    unavailable,
    signIn,
    problems,
    group,
    onimport,
  }: Props = $props();
  const profile = $derived(ownGithub(draft.docs.profile, login));
  const user = $derived(profile.github?.toLowerCase());
  const names = $derived(
    (profile.githubTab?.projects ?? []).filter(
      (name, i, all) =>
        all.findIndex(
          (el) => el.toLowerCase() === name.toLowerCase(),
        ) === i,
    ),
  );
  const room = $derived(MAX_POSTS - draft.docs.work.length);
  const chosen = $derived(names.map((name) => name.toLowerCase()));
  const linked = $derived(
    new Set(
      draft.docs.work.flatMap((post) => repositories(post.links)),
    ),
  );
  let selected = $state<Array<string>>([]);
  let prompt = $state(false);
  let importOpen = $state(false);
  let found = $state.raw<{
    user: string;
    request: ReturnType<typeof loadProjects>;
  }>();
  const request = $derived(
    found?.user === user ? found?.request : undefined,
  );

  function set(field: string, next: Partial<Profile>) {
    draft.change(`profile.${field}`, {
      profile: { ...profile, ...next },
    });
  }

  function connect() {
    if (login === undefined) {
      void signIn?.();
    } else {
      set("github!", { github: login, githubTab: { shown: true } });
    }
  }

  function disconnect() {
    found = undefined;
    selected = [];
    prompt = false;
    importOpen = false;
    draft.change("profile.github!", { profile: ownGithub(profile) });
  }

  function setTab(field: string, next: Profile["githubTab"]) {
    set(`githubTab.${field}!`, {
      githubTab: { ...profile.githubTab, ...next },
    });
  }

  function find() {
    if (user === undefined) {
      return;
    }
    found = { user, request: loadProjects(user, hosted) };
  }

  async function loadProjects(name: string, remote: boolean) {
    if (!remote) {
      return readGithubRepos(name);
    }
    const doc = await readOwnerGithub(name);
    return doc === undefined || doc === null
      ? err("GitHub is unavailable")
      : ok(doc.projects);
  }

  function feature(name: string, on: boolean) {
    const key = name.toLowerCase();
    const keep = names.filter((el) => el.toLowerCase() !== key);
    if (on && keep.length >= MAX_GITHUB_PROJECTS) {
      return;
    }
    setTab("projects", { projects: on ? [...keep, name] : keep });
  }

  function projectNames(repos: Array<GithubRepo>) {
    const live = repos
      .filter((repo) => !repo.fork && !repo.archived)
      .map(({ name }) => name);
    const known = live.map((name) => name.toLowerCase());
    // a chosen project can be older than our list reaches.
    const older = names.filter(
      (name) => !known.includes(name.toLowerCase()),
    );
    return [...live, ...older];
  }

  function pick(url: string, on: boolean) {
    prompt = false;
    selected = on
      ? [...selected, url]
      : selected.filter((el) => el !== url);
  }

  function add(projects: Array<GithubRepo>) {
    const posts = projects
      .filter(
        (repo) =>
          selected.includes(repo.html_url) &&
          !linked.has(repo.html_url.toLowerCase()),
      )
      .map(postFrom);
    if (posts.length === 0) {
      prompt = true;
      return;
    }
    if (posts.length > room) {
      return;
    }
    draft.change("work.import!", {
      work: [...posts, ...draft.docs.work],
    });
    selected = [];
    onimport();
  }

  function notesOf({ description, stargazers_count: n }: GithubRepo) {
    const stars = `${n.toLocaleString("en")} star${n === 1 ? "" : "s"}`;
    return description === null || description === ""
      ? [stars]
      : [description, stars];
  }

  function postFrom(repo: GithubRepo): Work {
    const home = URL.parse(repo.homepage ?? "");
    const links = [{ url: repo.html_url }];
    if (home?.protocol === "https:") {
      links.unshift({ url: home.href });
    }
    const language = repo.language?.trim();
    return {
      id: crypto.randomUUID(),
      title: repo.name,
      text: repo.description?.trim() || undefined,
      date: repo.created_at.slice(0, 7),
      links,
      credits: language ? [{ label: "Tools", value: language }] : [],
      pictures: [],
    };
  }
</script>

{#snippet choices(items: Array<string>)}
  <RepoList
    name="projects-search"
    empty=""
    items={items.map((name) => {
      const rank = chosen.indexOf(name.toLowerCase());
      return {
        id: name,
        name,
        notes: [],
        end: rank < 0 ? "" : String(rank + 1),
        checked: rank >= 0,
        disabled: rank < 0 && names.length >= MAX_GITHUB_PROJECTS,
      };
    })}
    onpick={feature}
  />
{/snippet}

{#snippet failure()}
  <p role="status">GitHub does not answer right now.</p>
  {#if user !== undefined}
    <a href={githubUrl(user)} rel="external">See all on GitHub</a>
  {/if}
{/snippet}

{#snippet connected()}
  <p class="connected"><Glyph name="github" />Connected as {login}</p>
  <Switch
    label="Show a GitHub tab"
    name="github-shown"
    checked={profile.githubTab?.shown === true}
    onchange={(shown) => setTab("shown", { shown })}
  />
  {#if problems.has("profile.githubTab.shown")}
    <p role="status">{problems.get("profile.githubTab.shown")}</p>
  {/if}
  <details>
    <summary>Projects on your tab</summary>
    <div class="part">
      <p>
        Pick up to six, in your order. Without any, your tab shows those
        with most stars.
      </p>
      <button
        type="button"
        class="shaped"
        data-field="github-projects"
        onclick={find}
      >
        Choose projects
      </button>
      {#if request === undefined}
        {@render choices(projectNames([]))}
      {:else}
        {#await request}
          <p aria-live="polite">Loading GitHub…</p>
        {:then res}
          {#if res.isErr()}
            {@render failure()}
            {@render choices(projectNames([]))}
          {:else}
            {#if res.value.limited}
              <p>Shows your 100 most recent projects.</p>
            {/if}
            {@render choices(projectNames(res.value.repos))}
          {/if}
        {/await}
      {/if}
      {#if problems.has("profile.githubTab.projects")}
        <p role="status">
          {problems.get("profile.githubTab.projects")}
        </p>
      {/if}
    </div>
  </details>
  <details>
    <summary>Add projects as posts</summary>
    <div class="part">
      <button
        type="button"
        class="shaped"
        onclick={() => {
          importOpen = true;
          find();
        }}
      >
        Find my projects
      </button>
      {#if importOpen && request !== undefined}
        {#await request}
          <p aria-live="polite">Loading GitHub…</p>
        {:then res}
          {#if res.isErr()}
            {@render failure()}
          {:else}
            {#if res.value.limited}
              <p>Shows your 100 most recent projects.</p>
            {/if}
            <RepoList
              name="import-search"
              empty="No projects to import."
              items={res.value.repos.map((repo) => {
                const added = linked.has(repo.html_url.toLowerCase());
                return {
                  id: repo.html_url,
                  name: repo.name,
                  notes: notesOf(repo),
                  end: added ? "Added" : "",
                  checked: !added && selected.includes(repo.html_url),
                  disabled: added,
                };
              })}
              onpick={pick}
            />
            <button
              type="button"
              class="shaped"
              onclick={() => add(res.value.repos)}
            >
              {selected.length === 0
                ? "Add posts"
                : `Add ${selected.length} post${selected.length === 1 ? "" : "s"}`}
            </button>
            {#if selected.length > room}
              <p role="status">
                Your site has room for {Math.max(0, room)} more post{room ===
                1
                  ? ""
                  : "s"}.
              </p>
            {/if}
            {#if prompt}<p role="status">Pick a few projects</p>{/if}
          {/if}
        {/await}
      {/if}
    </div>
  </details>
  <button type="button" class="quiet" onclick={disconnect}>
    Disconnect
  </button>
{/snippet}

<Group label="GitHub" active={group === "github"}>
  {#if unavailable}
    <p role="status">GitHub does not answer right now.</p>
  {:else if user !== undefined}
    {@render connected()}
  {:else if login !== undefined || signIn !== undefined}
    <p>Show your projects, activity and contributions on your page.</p>
    <button type="button" class="shaped" onclick={connect}>
      Connect GitHub
    </button>
  {:else}
    <p>Connect GitHub after you sign in.</p>
  {/if}
</Group>

<style>
  .part {
    display: grid;
    gap: var(--space-3);
  }

  .connected {
    --glyph-size: var(--icon-size);

    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  summary {
    min-block-size: var(--touch-size);
    align-content: center;
    font-weight: 600;
    cursor: pointer;
  }

  p {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  a,
  button {
    display: grid;
    place-items: center;
    min-block-size: var(--touch-size);
  }

  a {
    justify-self: start;
    color: var(--color-accent);
  }

  button {
    padding-inline: var(--space-3);
    background: var(--color-ink);
    color: var(--color-page);
  }

  .quiet {
    justify-self: start;
    background: transparent;
    color: var(--color-soft);
  }
</style>
