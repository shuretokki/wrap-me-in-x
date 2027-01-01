<script lang="ts">
  import { onMount, tick } from "svelte";
  import type { SiteDocuments } from "#lib/content/site.ts";
  import { createAccount } from "./account.svelte";
  import AccountPanel from "./AccountPanel.svelte";
  import Button from "./Button.svelte";
  import ButtonGroup from "./ButtonGroup.svelte";
  import HomeBar from "./HomeBar.svelte";
  import HomeVisits from "./HomeVisits.svelte";
  import LinkActions from "./LinkActions.svelte";
  import ListRow from "./ListRow.svelte";
  import Message from "./Message.svelte";
  import OfflineConfirm from "./OfflineConfirm.svelte";
  import StatusDot from "./StatusDot.svelte";

  let {
    visits,
  }: { visits?: { week: number; month: number } | undefined } =
    $props();
  const account = createAccount({ allowGuestDraft: false });
  const busy = $derived(account.action.working !== undefined);
  const canPublish = $derived(account.spare === undefined);
  const trouble = $derived(
    account.trouble ?? account.addressProblem?.message,
  );
  const waiting = $derived(
    canPublish && account.changed && !busy && trouble === undefined,
  );
  const canRepublish = $derived(
    !account.published && account.notice === null && canPublish,
  );
  const url = $derived(account.live);
  let docs = $state.raw<SiteDocuments>();
  let loadFailed = $state(false);
  let retryPublish = $state(false);
  let openedFrom = $state<"bar" | "row">();
  let offline: ReturnType<typeof OfflineConfirm>;
  let back = $state<HTMLElement>();
  let accountButton = $state<HTMLElement>();
  let accountRow: HTMLLIElement | undefined = $state();

  function load() {
    loadFailed = false;
    void account.storage.read().match(
      (val) => {
        docs = val;
        loadFailed = val === undefined && account.status === "member";
      },
      () => {
        loadFailed = true;
      },
    );
  }

  onMount(load);

  $effect(() => {
    if (account.status === "guest") {
      location.replace("/studio");
    }
  });

  async function showAccount(from?: "bar" | "row") {
    const previous = openedFrom;
    openedFrom = from;
    if (from !== undefined) retryPublish = false;
    await tick();
    if (from !== undefined) {
      back?.focus();
    } else {
      const row = accountRow?.querySelector("button");
      const opener = previous === "bar" ? accountButton : row;
      const visible = opener?.getClientRects().length;
      const alternate = previous === "bar" ? row : accountButton;
      (visible ? opener : alternate)?.focus();
    }
  }

  function publish() {
    if (docs !== undefined && canPublish && !busy) {
      retryPublish = true;
      void account.publish(account.address, docs);
    }
  }
</script>

{#snippet liveStatus()}
  <StatusDot state="live" text="Live" />
{/snippet}

<main class="studio">
  {#if openedFrom === undefined}
    <h1 class="visually-hidden">Your page</h1>
  {/if}
  {#if loadFailed}
    <Message
      text="Could not load your draft."
      problem
      action={{ label: "Try again", run: load }}
    />
    <Button kind="main" href="/studio" rel="external">Edit page</Button>
  {:else if account.status === "member" && docs !== undefined}
    {#if openedFrom !== undefined}
      <header class="account-head">
        <h1>Account</h1>
        <Button
          kind="quiet"
          bind:el={back}
          onclick={() => void showAccount()}>Back</Button
        >
      </header>
      <AccountPanel {account} {docs} login={account.githubLogin} />
    {:else}
      <HomeBar
        avatar={docs.profile.avatar}
        bind:el={accountButton}
        onclick={() => void showAccount("bar")}
      />
      {#if account.notice !== null}
        <div class="notice">
          <h2>We took your page down</h2>
          <p>{account.notice}</p>
          <p>Fix this, then publish again.</p>
        </div>
      {/if}
      <div class="home">
        <HomeVisits
          {visits}
          pages={account.pages}
          address={account.address}
          published={account.published}
          moderated={account.notice !== null}
        />
        <div class="actions">
          {#if waiting}
            <Message
              text="Changes waiting"
              note="Visitors can't see them yet"
              action={{
                label: "Publish",
                accessibleName: "Publish changes",
                run: publish,
                main: true,
              }}
            />
          {/if}
          {#if url !== undefined}
            <ListRow
              name={url.replace(/^https?:\/\//, "")}
              note={liveStatus}
              icon="globe"
              opens
              link={{
                href: url,
                target: "_blank",
                rel: "external noopener noreferrer",
              }}
            />
          {/if}
          {#if !canPublish}
            <p>You have two drafts. Choose one in our editor.</p>
          {/if}
          <ButtonGroup>
            {#if url !== undefined}
              {#key url}<LinkActions {url} />{/key}
            {/if}
            {#if canRepublish}
              <Button kind="main" {busy} onclick={publish}>
                Publish again
              </Button>
            {/if}
            <Button
              kind={waiting || canRepublish ? "normal" : "main"}
              icon="pencil"
              href="/studio"
              rel="external">Edit page</Button
            >
          </ButtonGroup>
          <ul
            aria-label="Page actions"
            class={{ offline: !account.published }}
          >
            {#if account.published}
              <li>
                <ListRow
                  name="Take page offline"
                  note="Your draft and address stay"
                  icon="eye"
                  danger
                  button={{
                    disabled: busy,
                    onclick: (e) => offline.show(e.currentTarget),
                  }}
                />
              </li>
            {/if}
            <li class="account-row" bind:this={accountRow}>
              <ListRow
                name="Account"
                note="Download, privacy and sign out"
                icon="user"
                opens
                button={{ onclick: () => void showAccount("row") }}
              />
            </li>
          </ul>
          <div class="feedback" aria-live="polite">
            {#if account.action.working !== undefined}
              <Message text={account.action.working} />
            {:else if trouble !== undefined}
              <Message
                text={trouble}
                problem
                action={retryPublish
                  ? { label: "Try again", run: publish }
                  : undefined}
              />
            {/if}
          </div>
        </div>
      </div>
    {/if}
  {:else if account.status !== "guest"}
    <p role="status">Loading…</p>
  {/if}
</main>
<OfflineConfirm
  bind:this={offline}
  onaction={() => {
    retryPublish = false;
    void account.takeDown();
  }}
/>

<style>
  main {
    display: grid;
    gap: var(--space-4);
    max-inline-size: var(--space-profile-width);
    margin-inline: auto;
    padding: var(--space-6) var(--space-4) var(--space-10);
  }

  main:has(.home) {
    align-content: safe center;
    min-block-size: 100dvh;
    padding-block: var(--space-6);
  }

  .home :global(.row) {
    padding-inline: var(--space-3);
    border-radius: var(--space-4);
  }

  .home :global(.row:focus-visible) {
    background: var(--color-focus);
    outline: var(--focus-width) solid var(--color-accent);
  }

  @media (hover: hover) and (pointer: fine) {
    .home :global(:where(.row):hover .go) {
      color: var(--color-accent);
    }
  }

  .account-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
  }

  h1 {
    font-size: var(--text-display);
    overflow-wrap: anywhere;
  }

  h2 {
    font-size: var(--text-title);
    font-weight: 600;
  }

  .home,
  .actions {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    gap: var(--space-4);
  }

  .notice {
    border: var(--line-width) solid var(--color-line);
    border-radius: var(--space-4);
    padding: var(--space-3) var(--space-4);
  }

  .notice h2 {
    color: var(--color-problem);
  }

  .feedback:empty {
    position: absolute;
  }

  li + li {
    border-block-start: var(--line-width) solid var(--color-line);
  }

  @media (width < 56.25em) {
    .account-row,
    .offline {
      display: none;
    }
  }

  @media (width >= 56.25em) {
    main:has(.home) {
      max-inline-size: var(--frame-home-max-width);
    }

    .home {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: start;
      gap: var(--space-10);
    }
  }
</style>
