<script lang="ts">
  import type { GithubRepo } from "#boundary/github.ts";
  import { repositories } from "#lib/content/counts.ts";
  import { MAX_POSTS } from "#lib/content/work-fields.ts";
  import Button from "./Button.svelte";
  import type { Draft } from "./draft.svelte";
  import { notesOf, postFrom } from "./github-import";
  import RepoList from "./RepoList.svelte";

  let { draft, repos }: { draft: Draft; repos: Array<GithubRepo> } =
    $props();
  let selected = $state<Array<string>>([]);
  let prompt = $state(false);
  const room = $derived(MAX_POSTS - draft.docs.work.length);
  const linked = $derived(
    new Set(
      draft.docs.work.flatMap((post) => repositories(post.links)),
    ),
  );
  const count = $derived(selected.length);
  const action = $derived(
    count === 0
      ? "Add posts"
      : `Add ${count} post${count === 1 ? "" : "s"}`,
  );

  function pick(url: string, on: boolean) {
    prompt = false;
    selected = on
      ? [...selected, url]
      : selected.filter((el) => el !== url);
  }

  function add() {
    const posts = repos.filter(
      ({ html_url: url }) =>
        selected.includes(url) && !linked.has(url.toLowerCase()),
    );
    if (posts.length === 0) {
      prompt = true;
      return;
    }
    if (posts.length > room) {
      return;
    }
    draft.change("work.import!", {
      work: [...posts.map(postFrom), ...draft.docs.work],
    });
    selected = [];
  }
</script>

<RepoList
  name="import-search"
  empty="No projects to import."
  items={repos.map((repo) => {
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
<Button kind="main" onclick={add}>{action}</Button>
{#if count > room}
  <p role="status">
    Your site has room for {Math.max(0, room)} more {room === 1
      ? "post"
      : "posts"}.
  </p>
{/if}
{#if prompt}<p role="status">Pick a few projects</p>{/if}

<style>
  p {
    color: var(--color-soft);
    font-size: var(--font-note);
  }
</style>
