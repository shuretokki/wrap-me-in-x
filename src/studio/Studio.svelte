<script lang="ts">
  import { page } from "$app/state";
  import { onMount, tick, untrack } from "svelte";
  import { ownGithub } from "#lib/content/github.ts";
  import { postName } from "#lib/content/post-name.ts";
  import type { SiteDocuments } from "#lib/content/site.ts";
  import type { Account } from "./account.svelte";
  import { checkDraft } from "./check";
  import { createDraft } from "./draft.svelte";
  import GithubPanel from "./GithubPanel.svelte";
  import { fieldOf, groupOf, tabs } from "./groups";
  import type { Section, SettingsLevel } from "./groups";
  import LookPanel from "./LookPanel.svelte";
  import { readFromPreview } from "./messages";
  import type { Part, ToPreview } from "./messages";
  import PreviewStage from "./PreviewStage.svelte";
  import ProfilePanel from "./ProfilePanel.svelte";
  import PublishDialog from "./PublishDialog.svelte";
  import { revealField, settingsFocus } from "./reveal";
  import SectionList from "./SectionList.svelte";
  import {
    backSettings,
    chooseTab,
    closeSettings,
    openSettings,
  } from "./settings-history.svelte";
  import SettingsCard from "./SettingsCard.svelte";
  import SettingsTabs from "./SettingsTabs.svelte";
  import SpareDraft from "./SpareDraft.svelte";
  import type { Spot } from "./spots";
  import Toolbar from "./Toolbar.svelte";
  import WorkAdd from "./WorkAdd.svelte";
  import WorkPanel from "./WorkPanel.svelte";
  import WorkPost from "./WorkPost.svelte";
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
  const postId = $derived(level?.postId);
  const post = $derived(
    draft.docs.work.find(({ id }) => id === postId),
  );
  const previewPost = $derived(
    good.docs.work.findIndex(({ id }) => id === postId),
  );
  const name = $derived(
    post === undefined ? undefined : postName(post),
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
    surface.syncRoom();
    send(
      idx < 0
        ? { type: "clear" }
        : { type: "mark", part, idx, alternatives },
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
        thread: section?.id === "thread" && postId,
      });
    }
  });

  $effect(() => {
    const sheet = level;
    if (sheet?.postId !== undefined && post === undefined) {
      void backSettings(1 - sheet.depth);
    }
  });

  $effect(() => {
    if (postId !== undefined && loads > 0) {
      void mark("work", previewPost);
    }
  });

  async function openRow(group: Section["id"]) {
    const sheet = level;
    if (sheet === undefined || sheet.group !== undefined) {
      return;
    }
    await openSettings({ tab: sheet.tab, postId: sheet.postId, group });
    if (section?.id !== group || sheet.tab === "Work") {
      return;
    }
    const [part, ...rest] = section.parts;
    if (part === undefined) {
      send({ type: "clear" });
    } else {
      await mark(part, 0, rest);
    }
  }

  async function openPost(id: string, field?: string) {
    await openSettings({ tab: "Work", postId: id });
    await tick();
    if (field !== undefined && content && level?.postId === id) {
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
      if (next?.group === undefined && next?.postId === undefined) {
        send({ type: "clear" });
      }
      if (content) {
        content.scrollTop = 0;
      }
      const target = stage?.querySelector<HTMLElement>(
        settingsFocus(next, from),
      );
      (
        target ??
        stage?.querySelector<HTMLElement>("[data-settings-title]")
      )?.focus();
    });
  });

  function visitor(on: boolean) {
    trying = on;
    if (on) {
      void closeSettings();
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
      void closeSettings();
    }
  }

  async function receive(e: MessageEvent<unknown>) {
    const msg = readFromPreview(e, frame?.contentWindow ?? null);
    if (msg === undefined) {
      return;
    }
    if (msg.type === "ready") {
      loads += 1;
      surface.syncRoom();
    }
    if (msg.type === "theme") {
      dark = msg.dark;
    }
    if (msg.type !== "pick" || trying) {
      return;
    }
    const spot = groupOf(msg.part);
    if (spot === undefined) {
      return;
    }
    if (msg.part === "work") {
      await pickPost(msg.idx);
      return;
    }
    await openSettings(spot);
    // a phone keyboard would hide what somebody just tapped.
    await tick();
    if (content && matchMedia("(pointer: fine)").matches) {
      revealField(content, fieldOf(msg.part, msg.idx));
    }
    await mark(msg.part, msg.idx);
  }

  async function pickPost(idx: number) {
    const id = good.docs.work[idx]?.id;
    if (
      id !== undefined &&
      draft.docs.work.some((el) => el.id === id)
    ) {
      const focus = matchMedia("(pointer: fine)").matches;
      await openPost(id, focus ? fieldOf("work", idx) : undefined);
    } else {
      await openSettings({ tab: "Work" });
    }
  }

  async function fix(spot: Spot) {
    trying = false;
    await openSettings(spot);
    stepToFix = spot.step;
    await tick();
    if (content) {
      revealField(content, spot.field);
    }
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
        onchoose={(id) => void chooseTab(id)}
      />
    {/if}
    {#if tab !== undefined}
      <SettingsCard
        name={section?.name ?? name ?? tab.id}
        parent={section === undefined && postId === undefined
          ? undefined
          : section === undefined
            ? tab.id
            : (name ?? tab.id)}
        bind:content
        onback={() => void backSettings(-1)}
        onclose={() => void closeSettings()}
      >
        {#snippet actions()}
          {#if tab.id === "Work" && postId === undefined}
            <WorkAdd {draft} onopen={openPost} />
          {/if}
        {/snippet}
        {#if tab.id === "Work"}
          {#if post !== undefined}
            {#key post.id}
              <WorkPost
                {draft}
                {post}
                problems={check.problems}
                section={section?.id}
                sections={tab.sections}
                {stepToFix}
                onchoose={(id) => void openRow(id)}
              />
            {/key}
          {:else}
            <WorkPanel
              {draft}
              problems={check.problems}
              onopen={(id) => void openPost(id)}
            />
          {/if}
        {:else if section === undefined}
          <SectionList
            tab={tab.id}
            sections={tab.sections}
            docs={draft.docs}
            onchoose={(id) => void openRow(id)}
          />
        {:else if tab.id === "Profile"}
          <ProfilePanel
            {draft}
            problems={check.problems}
            group={section.id}
            onmark={(part) => void mark(part)}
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
