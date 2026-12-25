<script lang="ts">
  import { pushState } from "$app/navigation";
  import { page } from "$app/state";
  import { onMount, tick, untrack } from "svelte";
  import { ownGithub } from "#lib/content/github.ts";
  import type { SiteDocuments } from "#lib/content/site.ts";
  import type { Account } from "./account.svelte";
  import { checkDraft } from "./check";
  import { createDraft } from "./draft.svelte";
  import GithubPanel from "./GithubPanel.svelte";
  import Glyph from "./Glyph.svelte";
  import { fieldOf, groupOf, groups, tabs } from "./groups";
  import type { Tab } from "./groups";
  import GroupsBar from "./GroupsBar.svelte";
  import LookPanel from "./LookPanel.svelte";
  import { readFromPreview } from "./messages";
  import type { Part, ToPreview } from "./messages";
  import ProfilePanel from "./ProfilePanel.svelte";
  import PublishDialog from "./PublishDialog.svelte";
  import { revealField } from "./reveal";
  import SpareDraft from "./SpareDraft.svelte";
  import type { Spot } from "./spots";
  import Toolbar from "./Toolbar.svelte";
  import WorkPanel from "./WorkPanel.svelte";
  // a studio starts from one site and never switches to another.
  let {
    start,
    account,
  }: {
    start: SiteDocuments;
    account?: Account;
  } = $props();
  const login = $derived(
    account === undefined ? start.profile.github : account.githubLogin,
  );
  const draft = untrack(() =>
    createDraft(
      start,
      account?.storage,
      account === undefined
        ? (docs) => ({
            ...docs,
            profile: ownGithub(docs.profile, login),
          })
        : undefined,
    ),
  );
  const check = $derived(checkDraft(draft.docs));
  let tab = $state<Tab>("Profile");
  let group = $state<string>("text");
  let post = $state(0);
  let stepToFix = $state<number>();
  let trying = $state(false);
  let narrow = $state(false);
  let dark = $state(matchMedia("(prefers-color-scheme: dark)").matches);
  let loads = $state(0); // how often our preview has loaded
  // a page cannot show broken addresses, and keeps its last good state.
  let good = $state.raw(untrack(() => ({ docs: start, css: "" })));
  let frame: HTMLIFrameElement;
  let content: HTMLElement;
  let dialog: ReturnType<typeof PublishDialog>;
  const open = $derived(page.state.sheet === true);
  const preview = $derived(
    account === undefined ? "page" : "/studio/page",
  );
  const send = (msg: ToPreview) =>
    frame.contentWindow?.postMessage(msg, location.origin);
  async function mark(part: Part, idx = 0) {
    // our preview needs a new order before it can find a piece.
    await tick();
    const id = draft.docs.work[idx]?.id;
    const at =
      part === "work"
        ? good.docs.work.findIndex((entry) => entry.id === id)
        : idx;
    send(at < 0 ? { type: "clear" } : { type: "mark", part, idx: at });
  }
  $effect(() => {
    if (check.problems.size === 0) {
      const profile = ownGithub(draft.docs.profile, login);
      good = { docs: { ...draft.docs, profile }, css: check.css };
    }
  });
  $effect(() => {
    if (loads > 0) {
      send({
        type: "show",
        ...good,
        dark,
        editing: !trying,
        github: tab === "Integrations",
        thread: group === "thread" && draft.docs.work[post]?.id,
      });
    }
  });

  function openSheet() {
    if (!open) {
      pushState("", { sheet: true });
    }
  }
  function choose(next: Tab) {
    if (open && next === tab) {
      history.back();
      return;
    }
    if (next !== tab) {
      send({ type: "clear" });
      tab = next;
      group = groups[next][0][0];
    }
    openSheet();
  }

  async function show(next: string) {
    group = next;
    await tick();
    content.scrollTop = 0;
  }

  async function receive(e: MessageEvent<unknown>) {
    const msg = readFromPreview(e, frame.contentWindow);
    if (msg?.type === "ready") {
      loads += 1;
    }
    if (msg?.type === "theme") {
      dark = msg.dark;
    }
    if (msg?.type !== "pick") {
      return;
    }
    const isWork = msg.part === "work";
    tab =
      msg.part === "github"
        ? "Integrations"
        : isWork
          ? "Work"
          : "Profile";
    if (isWork) {
      const id = good.docs.work[msg.idx]?.id;
      const at = draft.docs.work.findIndex((entry) => entry.id === id);
      post = at < 0 ? post : at;
    }
    openSheet();
    await show(groupOf[msg.part]);
    // a phone keyboard would hide what somebody just tapped.
    if (matchMedia("(pointer: fine)").matches) {
      revealField(content, fieldOf(msg.part, msg.idx));
    }
  }

  async function fix(spot: Spot) {
    ({ tab } = spot);
    post = spot.post ?? post;
    stepToFix = spot.step;
    openSheet();
    await show(spot.group);
    stepToFix = undefined;
    revealField(content, spot.field);
  }
  onMount(() => {
    void draft.restore();
  });
</script>

<svelte:window onmessage={receive} />
<div class={["studio", { open }]} inert={account?.status === "loading"}>
  <Toolbar
    {draft}
    accountSaving={account?.saving}
    problems={check.problems}
    onfix={(spot) => void fix(spot)}
    bind:dark
    bind:trying
    bind:narrow
    onpublish={() => dialog.show()}
  />
  <div class={["stage", { narrow }]}>
    <iframe bind:this={frame} src={preview} title="Your page"></iframe>
  </div>
  <div class="panel">
    <nav class="tabs" aria-label="Settings">
      {#each tabs as [name, icon] (name)}
        <button
          type="button"
          aria-pressed={tab === name}
          onclick={() => choose(name)}
        >
          <Glyph name={icon} />
          {name}
        </button>
      {/each}
    </nav>
    <GroupsBar
      groups={groups[tab]}
      {group}
      {open}
      onchoose={(id) => {
        void show(id);
        if (id === "footer" || id === "action") {
          void mark(id);
        }
      }}
      onclose={() => history.back()}
    />
    <div class="content" bind:this={content}>
      {#if tab === "Profile"}
        <ProfilePanel
          {draft}
          problems={check.problems}
          {group}
          onmark={(part) => void mark(part)}
        />
      {:else if tab === "Work"}
        <WorkPanel
          {draft}
          problems={check.problems}
          bind:group
          bind:idx={post}
          {stepToFix}
          onmark={(idx) => void mark("work", idx)}
          onnote={async (focus) => {
            await show("text");
            if (focus) {
              revealField(content, "text");
            }
          }}
        />
      {:else if tab === "Integrations"}
        <GithubPanel
          hosted={account !== undefined}
          {draft}
          {login}
          unavailable={account?.githubUnavailable === true}
          signIn={account?.status === "guest"
            ? account.signIn
            : undefined}
          problems={check.problems}
          {group}
          onimport={() => {
            post = 0;
          }}
        />
      {:else}
        <LookPanel {draft} problems={check.problems} {group} />
      {/if}
    </div>
  </div>
</div>

<PublishDialog
  bind:this={dialog}
  onreset={draft.reset}
  {account}
  docs={draft.docs}
  problems={check.problems.size}
/>

{#if account !== undefined}<SpareDraft {account} {draft} />{/if}

<style>
  .studio {
    position: fixed;
    inset: 0;
    display: grid;
    grid-template:
      "bar bar" auto
      "stage panel" minmax(0, 1fr) / minmax(0, 1fr)
      var(--panel-width);
    overflow: hidden;
    font-size: var(--font-interface);
  }

  .studio > :global(header) {
    grid-area: bar;
  }

  .stage {
    display: grid;
    grid-area: stage;
    justify-items: center;
    background: var(--color-raised);
  }

  iframe {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    border: 0;
    background: var(--color-page);
  }

  .narrow iframe {
    max-inline-size: var(--phone-width);
  }

  .panel {
    display: grid;
    grid-area: panel;
    grid-template-rows: auto minmax(0, 1fr);
    border-inline-start: var(--line-width) solid var(--color-line);
    background: var(--color-page);
  }

  .tabs {
    display: grid;
    grid-template-columns: repeat(4, auto);
    border-block-end: var(--line-width) solid var(--color-line);
  }

  .tabs button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    min-block-size: var(--tab-height);
    color: var(--color-soft);
    font-size: var(--font-tab);
    font-weight: 600;
  }

  .tabs [aria-pressed="true"] {
    box-shadow: var(--shadow-active);
    color: var(--color-ink);
  }

  .panel :global(:is(button, summary, li):focus-visible) {
    outline: var(--focus-width) solid var(--color-accent);
    outline-offset: calc(-1 * var(--focus-width));
  }

  .content {
    position: relative;
    display: grid;
    grid-auto-rows: max-content;
    align-content: start;
    gap: var(--space-6);
    overflow: hidden auto;
    padding: var(--space-5) var(--space-4) var(--space-10);
    overscroll-behavior: contain;
  }

  @media (width < 56.25em) {
    .studio {
      grid-template:
        "bar" auto
        "stage" minmax(0, 1fr)
        "panel" auto / minmax(0, 1fr);
    }

    .panel {
      grid-template: "content" auto "groups" auto "tabs" auto / minmax(
          0,
          1fr
        );
      border-block-start: var(--line-width) solid var(--color-line);
      border-inline-start: 0;
    }

    .tabs {
      grid-area: tabs;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      border-block-end: 0;
      touch-action: none;
    }

    .tabs button {
      display: grid;
      justify-items: center;
      gap: 0;
      padding-block: var(--space-1);
      line-height: calc(1.5 * var(--font-note));
    }

    .tabs [aria-pressed="true"] {
      box-shadow: none;
    }

    .open .tabs [aria-pressed="true"] {
      box-shadow: var(--shadow-active);
      color: var(--color-ink);
    }

    .content {
      grid-area: content;
      gap: var(--space-4);
      max-block-size: 38dvh;
      padding: var(--space-4);
    }

    .content:has(:global([data-adjusting])) {
      max-block-size: 60dvh;
    }

    .studio:not(.open) .content {
      display: none;
    }
  }
</style>
