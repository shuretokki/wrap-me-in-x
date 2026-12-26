<script lang="ts">
  import type { Account } from "./account.svelte";
  import AccountPanel from "./AccountPanel.svelte";
  import AccountSignIn from "./AccountSignIn.svelte";
  import type { Draft } from "./draft.svelte";
  import GithubPanel from "./GithubPanel.svelte";
  import Group from "./Group.svelte";
  import type { Section } from "./groups";
  import PublishForm from "./PublishForm.svelte";
  import { createReports } from "./reports.svelte";
  import ReportsPanel from "./ReportsPanel.svelte";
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

  const signedIn = $derived(account?.status === "member");
  const reports = createReports(() => account?.reportOwner);
  const rows = $derived(
    account === undefined
      ? sections.filter(({ id }) => id === "github")
      : sections.filter(
          ({ id }) =>
            id !== "reports" || account?.reportOwner !== undefined,
        ),
  );
  const open = $derived(
    reports.data?.reports.filter(({ closedAt }) => closedAt === null)
      .length,
  );
  const count = $derived(
    open === undefined
      ? "Check reports"
      : open === 0
        ? "None open"
        : `${open} open`,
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
      <AccountPanel {account} docs={draft.docs} {login} />
    {:else}
      <AccountSignIn {account} />
    {/if}
  </Group>
{:else if section === "reports" && account?.reportOwner !== undefined}
  <Group label="Reports" active>
    <ReportsPanel {reports} pages={account.pages} />
  </Group>
{:else}
  <SectionList
    tab="Site"
    sections={rows}
    docs={draft.docs}
    values={{
      address: account?.live ?? "Not published",
      account: signedIn ? (login ?? "Signed in") : "Not signed in",
      reports: count,
    }}
    {onchoose}
  />
{/if}
