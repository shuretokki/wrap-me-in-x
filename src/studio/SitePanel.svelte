<script lang="ts">
  import type { Account } from "./account.svelte";
  import AccountSignIn from "./AccountSignIn.svelte";
  import DeleteAccountDialog from "./DeleteAccountDialog.svelte";
  import type { Draft } from "./draft.svelte";
  import GithubPanel from "./GithubPanel.svelte";
  import Group from "./Group.svelte";
  import type { Section } from "./groups";
  import PublishForm from "./PublishForm.svelte";
  import SectionList from "./SectionList.svelte";

  let {
    account,
    draft,
    login,
    problems,
    section,
    sections,
    onchoose,
  }: {
    account: Account | undefined;
    draft: Draft;
    login: string | undefined;
    problems: Map<string, string>;
    section: Section["id"] | undefined;
    sections: Array<Section>;
    onchoose: (id: Section["id"]) => void;
  } = $props();

  const saving = {
    saved: "Saved",
    saving: "Saving…",
    failed: "Not saved",
  };
  const signedIn = $derived(account?.status === "member");
  let deletion = $state<ReturnType<typeof DeleteAccountDialog>>();
  const rows = $derived(
    account === undefined
      ? sections.filter(({ id }) => id === "github")
      : sections,
  );
</script>

{#if section === "github"}
  <GithubPanel
    hosted={account !== undefined}
    {draft}
    {login}
    unavailable={account?.githubUnavailable === true}
    signIn={account?.status === "guest" ? account.signIn : undefined}
    {problems}
    group={section}
  />
{:else if section === "address" && account !== undefined}
  <Group label="Address" active>
    <PublishForm {account} docs={draft.docs} problems={problems.size} />
  </Group>
{:else if section === "account" && account !== undefined}
  <Group label="Account" active>
    {#if signedIn}
      <p>
        {login === undefined ? "Signed in" : `Signed in as ${login}`}
      </p>
      <p role="status">{saving[account.saving]}</p>
      {#if account.action.working ?? account.trouble}
        <p role="status">{account.action.working ?? account.trouble}</p>
      {/if}
      {#if account.refused}
        <p>Your unsaved work will stay in this browser.</p>
      {/if}
      <button
        type="button"
        class="slim"
        aria-disabled={account.action.working !== undefined}
        onclick={() => void account.download(draft.docs)}
      >
        Download my site
      </button>
      <button
        type="button"
        class="slim"
        aria-disabled={account.action.working !== undefined}
        onclick={() => void account.signOut()}
        >{account.refused ? "Leave anyway" : "Sign out"}</button
      >
      <button
        type="button"
        class="slim delete"
        aria-disabled={account.action.working !== undefined}
        onclick={(e) => {
          if (account.action.working === undefined) {
            deletion?.show(e.currentTarget);
          }
        }}
      >
        Delete account
      </button>
      <a href="/privacy" rel="external">Privacy</a>
      <DeleteAccountDialog
        bind:this={deletion}
        {account}
        docs={draft.docs}
      />
    {:else}
      <AccountSignIn {account} />
    {/if}
  </Group>
{:else}
  <SectionList
    tab="Site"
    sections={rows}
    docs={draft.docs}
    values={{
      address: account?.live ?? "Not published",
      account: signedIn ? (login ?? "Signed in") : "Not signed in",
    }}
    {onchoose}
  />
{/if}

<style>
  p {
    color: var(--color-soft);
  }

  .delete {
    --fill: transparent;

    color: var(--color-problem);
  }

  a {
    display: grid;
    min-block-size: var(--touch-size);
    align-content: center;
    justify-self: start;
    color: var(--color-ink);
    text-decoration: underline;
  }

  [aria-disabled="true"] {
    opacity: 0.35;
  }
</style>
