<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import { pushState } from "$app/navigation";
  import { page } from "$app/state";
  import type { SiteDocuments } from "../lib/content/site";
  import type { Account } from "./account.svelte";
  import { checkDraft } from "./check";
  import { createDraft } from "./draft.svelte";
  import Glyph from "./Glyph.svelte";
  import { fieldOf, groupOf, groups } from "./groups";
  import type { Tab } from "./groups";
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

  const tabs: Array<[Tab, "user" | "briefcase" | "swatch"]> = [
    ["Profile", "user"],
    ["Work", "briefcase"],
    ["Look", "swatch"],
  ];
  // a studio starts from one site and never switches to another.
  let {
    start,
    account,
  }: {
    start: SiteDocuments;
    account?: Account;
  } = $props();
  const draft = untrack(() => createDraft(start, account?.storage));
  const check = $derived(checkDraft(draft.docs));
  let tab = $state<Tab>("Profile");
  let group = $state<string>("text");
  let post = $state(0);
  let trying = $state(false);
  let narrow = $state(false);
  let dark = $state(matchMedia("(prefers-color-scheme: dark)").matches);
  /** How often our preview has loaded. */
  let loads = $state(0);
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
    send({ type: "mark", part, idx });
  }

  $effect(() => {
    if (check.problems.size === 0) {
      good = { docs: draft.docs, css: check.css };
    }
  });

  $effect(() => {
    if (loads > 0) {
      send({ type: "show", ...good, dark, editing: !trying });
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
    tab = isWork ? "Work" : "Profile";
    post = isWork ? msg.idx : post;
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
    openSheet();
    await show(spot.group);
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
    <div class="groups">
      <div class="strip">
        {#each groups[tab] as [id, label] (id)}
          <button
            type="button"
            aria-pressed={group === id}
            onclick={() => {
              void show(id);
              if (id === "footer" || id === "action") {
                void mark(id);
              }
            }}>{label}</button
          >
        {/each}
      </div>
      <button
        class="done"
        type="button"
        aria-label="Close settings"
        onclick={() => history.back()}><Glyph name="check" /></button
      >
    </div>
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
          {group}
          bind:idx={post}
          onmark={(idx) => void mark("work", idx)}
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
    grid-template-columns: repeat(3, 1fr);
    border-block-end: var(--line-width) solid var(--color-line);
  }

  .tabs button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-block-size: var(--tab-height);
    color: var(--color-soft);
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

  .groups {
    display: none;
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
      border-block-end: 0;
      touch-action: none;
    }

    .tabs button {
      display: grid;
      justify-items: center;
      gap: 0;
      padding-block: var(--space-1);
      color: var(--color-soft);
      font-size: var(--font-note);
    }

    .tabs [aria-pressed="true"] {
      box-shadow: none;
    }

    .strip [aria-pressed="true"] {
      color: var(--color-accent);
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

    .open .groups {
      display: flex;
      grid-area: groups;
      border-block: var(--line-width) solid var(--color-line);
    }

    .strip {
      display: flex;
      flex: 1;
      overflow: auto hidden;
      padding-inline: var(--space-2);
      overscroll-behavior: contain;
      scrollbar-width: none;
      touch-action: pan-x;
    }

    .strip button {
      flex: none;
      min-block-size: var(--touch-size);
      padding-inline: var(--space-3);
      color: var(--color-soft);
      white-space: nowrap;
    }

    .done {
      display: grid;
      flex: none;
      place-items: center;
      inline-size: var(--tab-height);
      background: var(--color-ink);
      color: var(--color-page);
    }
  }
</style>
