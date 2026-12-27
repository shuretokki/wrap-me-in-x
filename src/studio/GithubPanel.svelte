<script lang="ts">
  import { err, ok } from "neverthrow";
  import { tick } from "svelte";
  import { githubUrl } from "#boundary/github-request.ts";
  import { readOwnerGithub } from "#boundary/github-snapshot.ts";
  import { readGithubRepos } from "#boundary/github.ts";
  import { ownGithub } from "#lib/content/github.ts";
  import { MAX_GITHUB_PROJECTS } from "#lib/content/projects.ts";
  import type { Profile } from "#lib/content/schema.ts";
  import Button from "./Button.svelte";
  import Confirm from "./Confirm.svelte";
  import type { Draft } from "./draft.svelte";
  import GithubChooser from "./GithubChooser.svelte";
  import GithubImporter from "./GithubImporter.svelte";
  import Group from "./Group.svelte";
  import ListRow from "./ListRow.svelte";
  import Message from "./Message.svelte";
  import Sheet from "./Sheet.svelte";
  import StatusDot from "./StatusDot.svelte";
  import Switch from "./Switch.svelte";

  let {
    draft,
    hosted,
    login,
    unavailable,
    signIn,
    problems,
  }: {
    draft: Draft;
    hosted: boolean;
    login: string | undefined;
    unavailable: boolean;
    signIn: (() => Promise<void>) | undefined;
    problems: Map<string, string>;
  } = $props();
  const profile = $derived(ownGithub(draft.docs.profile, login));
  const user = $derived(profile.github);
  const names = $derived(
    (profile.githubTab?.projects ?? []).filter(
      (name, i, all) =>
        all.findIndex(
          (el) => el.toLowerCase() === name.toLowerCase(),
        ) === i,
    ),
  );
  const shown = $derived(profile.githubTab?.shown === true);
  const problem = $derived(problems.get("profile.githubTab.projects"));
  const projects = "Projects on your tab";
  const importer = "Add projects as posts";
  type Panel = typeof projects | typeof importer;
  let sheet: ReturnType<typeof Sheet>;
  let opened = $state<Panel>();
  let request = $state.raw<ReturnType<typeof loadProjects>>();
  let confirm: ReturnType<typeof Confirm>;

  function connect() {
    if (login === undefined) {
      void signIn?.();
    } else {
      draft.change("profile.github!", {
        profile: {
          ...profile,
          github: login,
          githubTab: { shown: true },
        },
      });
    }
  }

  function setTab(field: string, next: Profile["githubTab"]) {
    draft.change(`profile.githubTab.${field}!`, {
      profile: {
        ...profile,
        githubTab: { ...profile.githubTab, ...next },
      },
    });
  }

  async function loadProjects(name: string) {
    if (!hosted) {
      return readGithubRepos(name);
    }
    const doc = await readOwnerGithub(name.toLowerCase());
    return doc === undefined || doc === null
      ? err("GitHub is unavailable")
      : ok(doc.projects);
  }

  async function open(title: Panel, from: HTMLElement) {
    if (user === undefined) {
      return;
    }
    opened = title;
    request = loadProjects(user);
    await tick();
    sheet.show(from);
  }
</script>

<Group label="Connections" active>
  <h3>GitHub</h3>
  {#if unavailable}
    <Message text="GitHub does not answer right now." problem />
  {:else if user !== undefined}
    <StatusDot state="live" text={`Connected as ${login ?? user}`} />
    <ul aria-label="GitHub settings">
      <li>
        <Switch
          label="GitHub tab"
          name="github-shown"
          icon="eye"
          hint={shown ? "Shown on your page" : "Hidden"}
          problem={problems.get("profile.githubTab.shown")}
          checked={shown}
          onchange={(val) => setTab("shown", { shown: val })}
        />
      </li>
      <li>
        <ListRow
          name={projects}
          icon="thread"
          opens
          note={names.length === 0
            ? "Your most starred"
            : `${names.length} of ${MAX_GITHUB_PROJECTS} chosen`}
          button={{
            "data-field": "github-projects",
            onclick: (e) => void open(projects, e.currentTarget),
          }}
        />
      </li>
      <li>
        <ListRow
          name={importer}
          icon="plus"
          opens
          note="Pick from your repositories"
          button={{
            onclick: (e) => void open(importer, e.currentTarget),
          }}
        />
      </li>
    </ul>
    <Button
      kind="danger"
      onclick={(e) => confirm.show(e.currentTarget)}
    >
      Disconnect
    </Button>
  {:else if login !== undefined || signIn !== undefined}
    <p>Show your projects, activity and contributions on your page.</p>
    <Button kind="main" onclick={connect}>Connect GitHub</Button>
  {:else}
    <p>Connect GitHub after you sign in.</p>
  {/if}
</Group>

<Confirm
  bind:this={confirm}
  title="Disconnect GitHub?"
  note={"Your GitHub tab and chosen projects leave your page after " +
    "you publish. Posts you added stay."}
  action="Yes, disconnect"
  stay="Stay connected"
  onaction={() =>
    draft.change("profile.github!", { profile: ownGithub(profile) })}
/>

<Sheet
  bind:this={sheet}
  title={opened ?? projects}
  onclose={() => {
    opened = undefined;
    request = undefined;
  }}
>
  {#if opened === projects}
    <p>
      Pick up to six, in your order. Without any, your tab shows those
      with most stars.
    </p>
  {/if}
  {#if request !== undefined}
    {#await request}
      <Message text="Loading GitHub…" />
    {:then res}
      {#if res.isErr()}
        <Message
          text="GitHub does not answer right now."
          problem
          action={{
            label: "Try again",
            run: () => {
              if (user !== undefined) request = loadProjects(user);
            },
          }}
        />
        {#if user !== undefined}
          <a href={githubUrl(user)} rel="external">See all on GitHub</a>
        {/if}
      {:else if res.value.limited}
        <p>Shows your 100 most recent projects.</p>
      {/if}
      {#if opened === projects && (res.isOk() || names.length > 0)}
        <GithubChooser
          repos={res.isOk() ? res.value.repos : []}
          {names}
          onchoose={(val) => setTab("projects", { projects: val })}
        />
      {:else if opened === importer && res.isOk()}
        <GithubImporter {draft} repos={res.value.repos} />
      {/if}
    {/await}
  {/if}
  {#if opened === projects && problem !== undefined}
    <p role="status">{problem}</p>
  {/if}
</Sheet>

<style>
  h3 {
    margin: 0;
    font: 600 var(--text-display) / 1.1 var(--font-heading);
  }

  li + li {
    border-block-start: var(--line-width) solid var(--color-line);
  }

  p {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  a {
    display: grid;
    min-block-size: var(--touch-size);
    align-content: center;
    justify-self: start;
    color: var(--color-accent);
  }
</style>
