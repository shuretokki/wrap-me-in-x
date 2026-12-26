<script lang="ts">
  import { onMount, tick } from "svelte";
  import type { SiteDocuments } from "#lib/content/site.ts";
  import { createAccount } from "./account.svelte";
  import AccountPanel from "./AccountPanel.svelte";
  import { isBlank } from "./blank";
  import Button from "./Button.svelte";
  import Glyph from "./Glyph.svelte";
  import LinkActions from "./LinkActions.svelte";
  import ListRow from "./ListRow.svelte";
  import Message from "./Message.svelte";
  import OfflineConfirm from "./OfflineConfirm.svelte";
  import StatusDot from "./StatusDot.svelte";

  let {
    visits,
  }: { visits?: { week: number; month: number } | undefined } =
    $props();
  const number = new Intl.NumberFormat("en");
  const account = createAccount({ allowGuestDraft: false });
  const busy = $derived(account.action.working !== undefined);
  const canPublish = $derived(account.spare === undefined);
  const waiting = $derived(canPublish && account.changed);
  const url = $derived(account.live);
  let docs = $state.raw<SiteDocuments>();
  let loadFailed = $state(false);
  let retryPublish = $state(false);
  let inAccount = $state(false);
  let offline: ReturnType<typeof OfflineConfirm>;
  let back = $state<HTMLElement>();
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

  async function showAccount(show: boolean) {
    inAccount = show;
    if (show) retryPublish = false;
    await tick();
    if (show) {
      back?.focus();
    } else {
      accountRow?.querySelector("button")?.focus();
    }
  }

  function publish() {
    if (docs !== undefined && canPublish && !busy) {
      retryPublish = true;
      void account.publish(account.address, docs);
    }
  }
</script>

<main class="studio">
  {#if loadFailed}
    <Message
      text="Could not load your draft."
      problem
      action={{ label: "Try again", run: load }}
    />
    <Button kind="main" href="/studio" rel="external">Edit page</Button>
  {:else if account.status === "member" && docs !== undefined}
    {#if inAccount}
      <header class="account-head">
        <h1>Account</h1>
        <Button
          kind="quiet"
          bind:el={back}
          onclick={() => void showAccount(false)}>Back</Button
        >
      </header>
      <AccountPanel {account} {docs} login={account.githubLogin} />
    {:else}
      <header class="identity">
        <span class="face">
          {#if isBlank(docs.profile.avatar)}
            <Glyph name="user" />
          {:else}
            <img src={docs.profile.avatar.src} alt="" />
          {/if}
        </span>
        <div>
          <h1>{docs.profile.name}</h1>
          <StatusDot
            state={account.published
              ? "live"
              : account.notice === null
                ? "offline"
                : "problem"}
            text={account.published
              ? "Your page is live"
              : "Your page is offline"}
          />
        </div>
      </header>

      {#if account.notice !== null}
        <div class="card notice">
          <h2>We took your page down</h2>
          <p>{account.notice}</p>
          <p>Fix this, then publish again.</p>
        </div>
      {/if}

      {#if waiting && !busy && account.trouble === undefined}
        <Message
          text="Changes waiting"
          note="You have changes that visitors can't see yet."
          action={{
            label: "Publish changes",
            run: publish,
            main: true,
          }}
        />
      {/if}

      {#if url !== undefined}
        <div class="card">
          <p class="address">{url.replace(/^https?:\/\//, "")}</p>
          {#key url}<LinkActions {url} />{/key}
        </div>
      {/if}

      {#if account.published && visits !== undefined}
        <div class="card">
          <h2>Visits</h2>
          {#if visits.month === 0}
            <p>No visits yet. Share your link to get some.</p>
          {:else}
            <dl>
              <div>
                <dt>Last 7 days</dt>
                <dd>{number.format(visits.week)}</dd>
              </div>
              <div>
                <dt>Last 30 days</dt>
                <dd>{number.format(visits.month)}</dd>
              </div>
            </dl>
          {/if}
          <p class="visit-note">
            Your own visits count too. Known bots don't.
          </p>
        </div>
      {/if}

      <div class="edit">
        {#if !canPublish}
          <p>You have two drafts. Choose one in our editor.</p>
        {/if}
        <Button
          kind={waiting ? "normal" : "main"}
          href="/studio"
          rel="external">Edit page</Button
        >
        {#if !account.published && account.notice === null && canPublish}
          <Button {busy} onclick={publish}>Publish again</Button>
        {/if}
      </div>

      <ul aria-label="Page actions">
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
        <li bind:this={accountRow}>
          <ListRow
            name="Account"
            note="Download, privacy and sign out"
            icon="user"
            opens
            button={{ onclick: () => void showAccount(true) }}
          />
        </li>
      </ul>

      <div class="feedback" aria-live="polite">
        {#if account.action.working !== undefined}
          <Message text={account.action.working} />
        {:else if account.trouble !== undefined}
          <Message
            text={account.trouble}
            problem
            action={retryPublish
              ? { label: "Try again", run: publish }
              : undefined}
          />
        {:else if account.addressProblem !== undefined}
          <Message text={account.addressProblem.message} problem />
        {/if}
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

  .identity,
  .account-head {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .account-head {
    justify-content: space-between;
  }

  .face {
    display: grid;
    flex: none;
    place-items: center;
    overflow: clip;
    inline-size: var(--frame-section-row-height);
    block-size: var(--frame-section-row-height);
    border-radius: var(--corner-control);
    background: var(--color-raised);
  }

  img {
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }

  h1 {
    font-size: var(--text-display);
    overflow-wrap: anywhere;
  }

  h2 {
    font-size: var(--text-title);
    font-weight: 600;
  }

  .card,
  .edit {
    display: grid;
    gap: var(--space-2);
  }

  .card {
    justify-items: start;
    border: var(--line-width) solid var(--color-line);
    border-radius: var(--space-4);
    padding: var(--space-3) var(--space-4);
  }

  .notice h2 {
    color: var(--color-problem);
  }

  .address {
    overflow-wrap: anywhere;
  }

  dl {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-6);
    margin: 0;
  }

  dd {
    margin: 0;
    font-size: var(--text-count);
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  dt,
  .visit-note {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  .feedback:empty {
    position: absolute;
  }

  li + li {
    border-block-start: var(--line-width) solid var(--color-line);
  }
</style>
