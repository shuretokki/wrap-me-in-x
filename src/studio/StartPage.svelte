<script lang="ts">
  import { onMount, tick } from "svelte";
  import type { SiteDocuments } from "#lib/content/site.ts";
  import { createAccount } from "./account.svelte";
  import AccountPanel from "./AccountPanel.svelte";
  import { isBlank } from "./blank";
  import Glyph from "./Glyph.svelte";
  import ListRow from "./ListRow.svelte";

  let {
    visits,
  }: { visits?: { week: number; month: number } | undefined } =
    $props();
  const number = new Intl.NumberFormat("en");
  const account = createAccount();
  const busy = $derived(account.action.working !== undefined);
  const canPublish = $derived(account.spare === undefined);
  const waiting = $derived(canPublish && account.changed);
  const url = $derived(account.live);
  let canShare = $state(false);
  let docs = $state.raw<SiteDocuments>();
  let loadFailed = $state(false);
  let inAccount = $state(false);
  let sure = $state(false);
  let feedback = $state("");
  let back: HTMLButtonElement | undefined = $state();
  let accountRow: HTMLLIElement | undefined = $state();

  onMount(() => {
    canShare = typeof navigator.share === "function";
    void account.storage.read().match(
      (val) => {
        docs = val;
        loadFailed = val === undefined && account.status === "member";
      },
      () => {
        loadFailed = true;
      },
    );
  });

  $effect(() => {
    if (account.status === "guest") {
      location.replace("/studio");
    }
  });

  async function showAccount(show: boolean) {
    inAccount = show;
    sure = false;
    await tick();
    if (show) {
      back?.focus();
    } else {
      accountRow?.querySelector("button")?.focus();
    }
  }

  function publish() {
    if (docs !== undefined && canPublish && !busy) {
      sure = false;
      void account.publish(account.address, docs);
    }
  }

  function takeDown() {
    if (busy) {
      return;
    }
    if (sure) {
      sure = false;
      feedback = "";
      void account.takeDown();
    } else {
      sure = true;
    }
  }

  async function copyLink(url: string) {
    feedback = "";
    try {
      await navigator.clipboard.writeText(url);
      feedback = "Link copied.";
    } catch {
      feedback = "Could not copy the link. Try again.";
    }
  }

  async function shareLink(url: string) {
    feedback = "";
    try {
      await navigator.share({ url });
    } catch (err) {
      const cancelled =
        typeof err === "object" &&
        err !== null &&
        "name" in err &&
        err.name === "AbortError";
      if (!cancelled) {
        feedback = "Could not share the link. Try again.";
      }
    }
  }
</script>

<main class="studio">
  {#if loadFailed}
    <p role="alert">Could not load your draft.</p>
    <a class="slim main" href="/studio" rel="external">Edit page</a>
  {:else if account.status === "member" && docs !== undefined}
    {#if inAccount}
      <header class="account-head">
        <h1>Account</h1>
        <button
          class="slim"
          type="button"
          bind:this={back}
          onclick={() => void showAccount(false)}>Back</button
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
          <p class={["state", { live: account.published }]}>
            {account.published
              ? "Your page is live"
              : "Your page is offline"}
          </p>
        </div>
      </header>

      {#if account.notice !== null}
        <div class="card notice">
          <h2>We took your page down</h2>
          <p>{account.notice}</p>
          <p>Fix this, then publish again.</p>
        </div>
      {/if}

      {#if waiting}
        <div class="card">
          <p>You have changes that visitors can't see yet.</p>
          <button
            class="slim main"
            type="button"
            aria-disabled={busy}
            onclick={publish}>Publish changes</button
          >
        </div>
      {/if}

      {#if url !== undefined}
        <div class="card">
          <p class="address">{url.replace(/^https?:\/\//, "")}</p>
          <div class="links">
            <a
              class="slim"
              href={url}
              target="_blank"
              rel="external noopener noreferrer">View</a
            >
            <button
              class="slim"
              type="button"
              onclick={() => void copyLink(url)}>Copy link</button
            >
            {#if canShare}
              <button
                class="slim"
                type="button"
                onclick={() => void shareLink(url)}>Share</button
              >
            {/if}
          </div>
          <p class="feedback" role="status">{feedback}</p>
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
        <a
          class={["slim", { main: !waiting }]}
          href="/studio"
          rel="external">Edit page</a
        >
        {#if !account.published && account.notice === null && canPublish}
          <button
            class="slim"
            type="button"
            aria-disabled={busy}
            onclick={publish}>Publish again</button
          >
        {/if}
      </div>

      <ul aria-label="Page actions">
        {#if account.published}
          <li>
            <ListRow
              name={sure ? "Sure?" : "Take page offline"}
              note="Your draft and address stay"
              icon="eye"
              danger
              button={{ "aria-disabled": busy, onclick: takeDown }}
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

      <p class="feedback" role="status">
        {account.action.working ??
          account.trouble ??
          account.addressProblem?.message}
      </p>
    {/if}
  {:else if account.status !== "guest"}
    <p role="status">Loading…</p>
  {/if}
</main>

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
    font-size: var(--font-profile);
    overflow-wrap: anywhere;
  }

  h2 {
    font-size: var(--font-interface);
    font-weight: 600;
  }

  .state {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--color-soft);
  }

  .state::before {
    inline-size: var(--space-2);
    block-size: var(--space-2);
    border-radius: var(--corner-control);
    background: currentcolor;
    content: "";
  }

  .live::before {
    background: var(--color-accent);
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

  .links {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  a {
    color: var(--color-ink);
    text-decoration: none;
  }

  .main {
    --fill: var(--color-ink);

    color: var(--color-page);
  }

  dl {
    display: flex;
    gap: var(--space-6);
    margin: 0;
  }

  dd {
    margin: 0;
    font-size: var(--font-profile);
    overflow-wrap: anywhere;
  }

  dt,
  .visit-note,
  .feedback {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  .feedback:empty {
    position: absolute;
  }

  [aria-disabled="true"] {
    opacity: 0.35;
  }

  li + li {
    border-block-start: var(--line-width) solid var(--color-line);
  }
</style>
