<script lang="ts">
  import { pushState, replaceState } from "$app/navigation";
  import { page } from "$app/state";
  import { onMount, tick, untrack } from "svelte";
  import { ownGithub } from "#lib/content/github.ts";
  import type { SiteDocuments } from "#lib/content/site.ts";
  import type { Account } from "./account.svelte";
  import { checkDraft } from "./check";
  import { createDraft } from "./draft.svelte";
  import GithubPanel from "./GithubPanel.svelte";
  import { fieldOf, groupOf, tabs } from "./groups";
  import type { Section, SettingsLevel, Tab } from "./groups";
  import LookPanel from "./LookPanel.svelte";
  import { readFromPreview } from "./messages";
  import type { Part, ToPreview } from "./messages";
  import PreviewStage from "./PreviewStage.svelte";
  import ProfilePanel from "./ProfilePanel.svelte";
  import PublishDialog from "./PublishDialog.svelte";
  import { revealField } from "./reveal";
  import SectionList from "./SectionList.svelte";
  import SettingsCard from "./SettingsCard.svelte";
  import SettingsTabs from "./SettingsTabs.svelte";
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
  let post = $state(0);
  let stepToFix = $state<number>();
  let trying = $state(false);
  let narrow = $state(false);
  let dark = $state(matchMedia("(prefers-color-scheme: dark)").matches);
  let loads = $state(0); // how often our preview has loaded
  // a page cannot show broken addresses, and keeps its last good state.
  let good = $state.raw(untrack(() => ({ docs: start, css: "" })));
  let frame = $state<HTMLIFrameElement>();
  let stage = $state<HTMLElement>();
  let surface: ReturnType<typeof PreviewStage>;
  let content = $state<HTMLElement>();
  let dialog: ReturnType<typeof PublishDialog>;
  const level = $derived(trying ? undefined : page.state.sheet);
  const tab = $derived(tabs.find(({ id }) => id === level?.tab));
  const section = $derived(
    tab?.sections.find(({ id }) => id === level?.group),
  );
  let focused: SettingsLevel | undefined;
  const preview = $derived(
    account === undefined ? "page" : "/studio/page",
  );
  const send = (msg: ToPreview) =>
    frame?.contentWindow?.postMessage(msg, location.origin);
  async function mark(part: Part, idx = 0, alternatives?: Array<Part>) {
    const active = level;
    // our preview needs a new order before it can find a piece.
    await tick();
    if (active === undefined || level !== active) {
      return;
    }
    const id = draft.docs.work[idx]?.id;
    const at =
      part === "work" && good.docs.work.length > 0
        ? good.docs.work.findIndex((entry) => entry.id === id)
        : idx;
    surface.syncRoom();
    send(
      at < 0
        ? { type: "clear" }
        : { type: "mark", part, idx: at, alternatives },
    );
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
        github: section?.id === "github",
        thread: section?.id === "thread" && draft.docs.work[post]?.id,
      });
    }
  });

  function close() {
    if (page.state.sheet !== undefined) {
      history.go(-page.state.sheet.depth);
    }
  }

  async function back() {
    const sheet = level;
    if (sheet === undefined) {
      return;
    }
    if (sheet.listed === true) {
      history.back();
    } else {
      await replaceState("", {
        sheet: { tab: sheet.tab, depth: sheet.depth },
      });
    }
  }

  async function choose(next: Tab) {
    const sheet = level;
    if (sheet === undefined) {
      await pushState("", { sheet: { tab: next, depth: 1 } });
    } else if (next !== sheet.tab) {
      await replaceState("", {
        sheet: { tab: next, depth: sheet.depth },
      });
    } else if (sheet.group !== undefined) {
      await back();
    } else {
      close();
    }
  }

  async function openRow(group: Section["id"]) {
    const sheet = level;
    if (sheet === undefined || sheet.group !== undefined) {
      return;
    }
    await pushState("", {
      sheet: { ...sheet, group, depth: sheet.depth + 1, listed: true },
    });
    if (section?.id !== group) {
      return;
    }
    const [part, ...rest] = section.parts;
    if (part === undefined) {
      send({ type: "clear" });
    } else {
      await mark(part, part === "work" ? post : 0, rest);
    }
  }

  async function show(tab: Tab, group: Section["id"], field?: string) {
    const sheet = page.state.sheet;
    trying = false;
    if (sheet === undefined) {
      await pushState("", { sheet: { tab, group, depth: 1 } });
    } else if (sheet.tab !== tab || sheet.group !== group) {
      const listed = sheet.tab === tab && sheet.listed === true;
      await replaceState("", {
        sheet: {
          tab,
          group,
          depth: sheet.depth,
          ...(listed ? { listed } : {}),
        },
      });
    }
    // a new level focuses its title first.
    await tick();
    if (field !== undefined && content) {
      revealField(content, field);
    }
  }

  $effect(() => {
    const next = level;
    const from = focused;
    focused = next;
    untrack(() => {
      if (next === from) {
        return;
      }
      if (next?.group === undefined) {
        send({ type: "clear" });
      }
      if (content) {
        content.scrollTop = 0;
      }
      let target = "[data-settings-title]";
      if (next === undefined) {
        target = `[data-settings-tab="${from?.tab}"]`;
      } else if (
        next.group === undefined &&
        from?.group !== undefined &&
        next.tab === from.tab
      ) {
        target = `[data-settings-section="${from.group}"]`;
      }
      stage?.querySelector<HTMLElement>(target)?.focus();
    });
  });

  function visitor(on: boolean) {
    trying = on;
    if (on) {
      close();
    }
  }

  function keys(e: KeyboardEvent) {
    if (e.key !== "Escape" || e.defaultPrevented || !level) {
      return;
    }
    const doc = e.view?.document ?? document;
    const overlay =
      'dialog[open], :popover-open, details[name="colour"][open]';
    if (doc.querySelector(overlay) === null) {
      close();
    }
  }

  async function receive(e: MessageEvent<unknown>) {
    const msg = readFromPreview(e, frame?.contentWindow ?? null);
    if (msg?.type === "ready") {
      loads += 1;
      surface.syncRoom();
    }
    if (msg?.type === "theme") {
      dark = msg.dark;
    }
    if (msg?.type !== "pick" || trying) {
      return;
    }
    const spot = groupOf(msg.part);
    if (spot === undefined) {
      return;
    }
    if (msg.part === "work") {
      const id = good.docs.work[msg.idx]?.id;
      const at = draft.docs.work.findIndex((entry) => entry.id === id);
      post = at < 0 ? post : at;
    }
    // a phone keyboard would hide what somebody just tapped.
    const field = matchMedia("(pointer: fine)").matches
      ? fieldOf(msg.part, msg.idx)
      : undefined;
    await show(spot.tab, spot.group, field);
    await mark(msg.part, msg.part === "work" ? post : msg.idx);
  }

  async function fix(spot: Spot) {
    post = spot.post ?? post;
    stepToFix = spot.step;
    await show(spot.tab, spot.group, spot.field);
    stepToFix = undefined;
  }
  onMount(() => {
    void draft.restore();
  });
</script>

<svelte:window onmessage={(e) => void receive(e)} onkeydown={keys} />
<div class="studio" inert={account?.status === "loading"}>
  <Toolbar
    {draft}
    accountSaving={account?.saving}
    problems={check.problems}
    onfix={(spot) => void fix(spot)}
    bind:dark
    bind:trying={() => trying, visitor}
    bind:narrow
    onpublish={() => dialog.show()}
  />
  <PreviewStage
    bind:this={surface}
    bind:element={stage}
    bind:frame
    src={preview}
    {narrow}
    editing={!trying}
    card={level === undefined
      ? undefined
      : (content?.parentElement ?? undefined)}
    onload={() =>
      frame?.contentWindow?.addEventListener("keydown", keys)}
  >
    {#if !trying}
      <SettingsTabs
        active={level?.tab}
        onchoose={(id) => void choose(id)}
      />
    {/if}
    {#if tab !== undefined}
      <SettingsCard
        name={section?.name ?? tab.id}
        parent={section === undefined ? undefined : tab.id}
        bind:content
        onback={() => void back()}
        onclose={close}
      >
        {#if section === undefined}
          <SectionList
            tab={tab.id}
            sections={tab.sections}
            docs={draft.docs}
            {post}
            onchoose={(id) => void openRow(id)}
          />
        {:else if tab.id === "Profile"}
          <ProfilePanel
            {draft}
            problems={check.problems}
            group={section.id}
            onmark={(part) => void mark(part)}
          />
        {:else if tab.id === "Work"}
          <WorkPanel
            {draft}
            problems={check.problems}
            bind:section={
              () => section.id, (id) => void show("Work", id)
            }
            bind:idx={post}
            {stepToFix}
            onmark={(idx) => void mark("work", idx)}
            onnote={(focus) =>
              show("Work", "text", focus ? "text" : undefined)}
          />
        {:else if tab.id === "Site"}
          <GithubPanel
            hosted={account !== undefined}
            {draft}
            {login}
            unavailable={account?.githubUnavailable === true}
            signIn={account?.status === "guest"
              ? account.signIn
              : undefined}
            problems={check.problems}
            group={section.id}
            onimport={() => {
              post = 0;
            }}
          />
        {:else}
          <LookPanel
            {draft}
            problems={check.problems}
            group={section.id}
          />
        {/if}
      </SettingsCard>
    {/if}
  </PreviewStage>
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
    grid-template-rows: auto minmax(0, 1fr);
    overflow: hidden;
    font-size: var(--font-interface);
  }
</style>
