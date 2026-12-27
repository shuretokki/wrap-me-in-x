<script lang="ts">
  import type { GithubRepo } from "#boundary/github.ts";
  import { MAX_GITHUB_PROJECTS } from "#lib/content/projects.ts";
  import RepoList from "./RepoList.svelte";

  let {
    repos,
    names,
    onchoose,
  }: {
    repos: Array<GithubRepo>;
    names: Array<string>;
    onchoose: (names: Array<string>) => void;
  } = $props();
  const chosen = $derived(names.map((name) => name.toLowerCase()));
  const live = $derived(
    repos
      .filter((repo) => !repo.fork && !repo.archived)
      .map(({ name }) => name),
  );
  const known = $derived(
    new Set(live.map((name) => name.toLowerCase())),
  );
  // a chosen project can be older than our list reaches.
  const older = $derived(
    names.filter((name) => !known.has(name.toLowerCase())),
  );

  function feature(name: string, on: boolean) {
    const key = name.toLowerCase();
    const keep = names.filter((el) => el.toLowerCase() !== key);
    if (on && keep.length >= MAX_GITHUB_PROJECTS) {
      return;
    }
    onchoose(on ? [...keep, name] : keep);
  }
</script>

<RepoList
  name="projects-search"
  empty="No projects yet"
  items={[...live, ...older].map((name) => {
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
