<script lang="ts">
  import type { SiteDocuments } from "#lib/content/site.ts";
  import type { Account } from "./account.svelte";
  import { isBlank } from "./blank";
  import DeleteAccountDialog from "./DeleteAccountDialog.svelte";
  import Glyph from "./Glyph.svelte";
  import ListRow from "./ListRow.svelte";

  let {
    account,
    docs,
    login,
    showHome = false,
  }: {
    account: Account;
    docs: SiteDocuments;
    login: string | undefined;
    showHome?: boolean;
  } = $props();

  const saving = {
    saved: "All changes saved",
    saving: "Saving…",
    failed: "Not saved",
  };
  const avatar = $derived(docs.profile.avatar);
  const busy = $derived(account.action.working !== undefined);
  let deletion = $state<ReturnType<typeof DeleteAccountDialog>>();
</script>

<header>
  <span class="face">
    {#if isBlank(avatar)}
      <Glyph name="user" />
    {:else}
      <img src={avatar.src} alt="" />
    {/if}
  </span>
  <div>
    <strong>{login ?? docs.profile.name}</strong>
    <p role="status">
      {account.action.working ??
        account.trouble ??
        saving[account.saving]}
    </p>
  </div>
</header>

{#if account.refused}
  <p>Your unsaved work will stay in this browser.</p>
{/if}

<ul aria-label="Account actions">
  {#if showHome && account.address !== ""}
    <li>
      <ListRow
        name="Your page"
        note="See, share and publish it"
        icon="globe"
        opens
        link={{ href: "/home", rel: "external" }}
      />
    </li>
  {/if}
  {#if account.runs}
    <li>
      <ListRow
        name="Admin"
        note="Reports and blocked accounts"
        icon="alert"
        opens
        link={{ href: "/admin", rel: "external" }}
      />
    </li>
  {/if}
  <li>
    <ListRow
      name="Download my site"
      note="Texts, settings and pictures in one file"
      icon="download"
      button={{
        "aria-disabled": busy,
        onclick: () => void account.download(docs),
      }}
    />
  </li>
  <li>
    <ListRow
      name="Command line sign-ins"
      note="See and revoke terminal access"
      icon="lock"
      opens
      link={{ href: "/account", rel: "external" }}
    />
  </li>
  <li>
    <ListRow
      name="Privacy"
      note="What we keep, and for how long"
      icon="lock"
      opens
      link={{ href: "/privacy", rel: "external" }}
    />
  </li>
  <li>
    <ListRow
      name={account.refused ? "Leave anyway" : "Sign out"}
      note={account.published
        ? "Your page stays online"
        : "Your draft stays in your account"}
      icon="leave"
      button={{
        "aria-disabled": busy,
        onclick: () => void account.signOut(),
      }}
    />
  </li>
  <li>
    <ListRow
      name="Delete account"
      note="Removes your page and all your data"
      icon="trash"
      opens
      danger
      button={{
        "aria-disabled": busy,
        onclick: (e) => {
          if (!busy) {
            deletion?.show(e.currentTarget);
          }
        },
      }}
    />
  </li>
</ul>
<DeleteAccountDialog bind:this={deletion} {account} {docs} />

<style>
  header {
    display: flex;
    align-items: center;
    gap: var(--space-3);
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

  header div {
    min-inline-size: 0;
    overflow-wrap: anywhere;
  }

  header strong {
    font-weight: 600;
  }

  p {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  li + li {
    border-block-start: var(--line-width) solid var(--color-line);
  }
</style>
