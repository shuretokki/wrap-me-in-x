<script lang="ts">
  import { linkLabel } from "#lib/content/links.ts";
  import { postName } from "#lib/content/post-name.ts";
  import type { Work } from "#lib/content/schema.ts";
  import {
    WORK_RESULT_LIMIT_CHARS,
    WORK_ROLE_LIMIT_CHARS,
  } from "#lib/content/work-fields.ts";
  import { MAX_PINNED } from "#lib/content/work-order.ts";
  import { isBlank } from "./blank";
  import Button from "./Button.svelte";
  import Confirm from "./Confirm.svelte";
  import DateField from "./DateField.svelte";
  import type { Draft } from "./draft.svelte";
  import Field from "./Field.svelte";
  import { filled } from "./filled";
  import Group from "./Group.svelte";
  import type { Section } from "./groups";
  import LinkList from "./LinkList.svelte";
  import SectionList from "./SectionList.svelte";
  import Switch from "./Switch.svelte";
  import ThreadGroup from "./ThreadGroup.svelte";
  import WorkCredits from "./WorkCredits.svelte";
  import WorkMedia from "./WorkMedia.svelte";

  const MAX_LINKS = 6;
  let {
    draft,
    post,
    problems,
    section,
    sections,
    stepToFix,
    onchoose,
  }: {
    draft: Draft;
    post: Work;
    problems: Map<string, string>;
    section: Section["id"] | undefined;
    sections: Array<Section>;
    stepToFix: number | undefined;
    onchoose: (id: Section["id"]) => void;
  } = $props();
  let confirm = $state<ReturnType<typeof Confirm>>();
  const work = $derived(draft.docs.work);
  const idx = $derived(work.findIndex(({ id }) => id === post.id));
  const pinFull = $derived(
    post.pinned !== true &&
      work.filter((el) => el.pinned).length >= MAX_PINNED,
  );
  const problem = (name: string) => problems.get(`work.${idx}.${name}`);

  function set(name: string, patch: Partial<Work>) {
    draft.change(`work.${post.id}.${name}`, {
      work: work.map((el) =>
        el.id === post.id ? { ...el, ...patch } : el,
      ),
    });
  }

  function remove() {
    draft.change("work.remove!", {
      work: work.filter(({ id }) => id !== post.id),
    });
  }
</script>

{#if section === undefined}
  <Group label="Text" active>
    <Field
      label="Title"
      name="title"
      value={post.title ?? ""}
      problem={problem("title")}
      onchange={(title) => set("title", { title: filled(title) })}
    />
    <Field
      label="About it"
      name="text"
      long
      value={post.text ?? ""}
      problem={problem("text")}
      onchange={(text) => set("text", { text: filled(text) })}
    />
    <DateField
      label="When"
      name="date"
      empty="Add a date"
      value={post.date ?? ""}
      problem={problem("date")}
      onchange={(date) => set("date!", { date })}
    />
    <Switch
      label="Pin to top"
      name="pinned"
      checked={post.pinned === true}
      disabled={pinFull}
      hint={pinFull ? "Four posts are pinned already." : undefined}
      problem={problem("pinned")}
      onchange={(pin) => set("pinned!", { pinned: pin })}
    />
    <Switch
      label="Show on page"
      name="hidden"
      checked={post.hidden !== true}
      hint="Publish to update what visitors see."
      onchange={(show) => set("hidden!", { hidden: !show })}
    />
  </Group>
  <SectionList
    tab="Work"
    {sections}
    docs={draft.docs}
    {post}
    {onchoose}
  />
  <Button
    kind="danger"
    icon="trash"
    style="justify-self: start"
    onclick={(e) => confirm?.show(e.currentTarget)}
  >
    Remove post
  </Button>
  <Confirm
    bind:this={confirm}
    title={`Remove ${postName(post)}?`}
    picture={post.pictures.find((pic) => !isBlank(pic))?.src}
    note="Undo can restore this post while this studio stays open."
    action="Remove post"
    stay="Keep post"
    onaction={remove}
  />
{:else if section === "media"}
  <WorkMedia {draft} {post} {problem} {set} />
{:else if section === "thread"}
  <ThreadGroup {post} {work} {stepToFix} {problem} {set} />
{:else if section === "links"}
  <Group label="Links" active>
    <LinkList
      links={post.links}
      max={MAX_LINKS}
      name="link"
      guess={(url) => linkLabel({ url, label: undefined })}
      {problem}
      onchange={(name, links) =>
        set(name, {
          links: links.map(({ url, label }) => ({ url, label })),
        })}
    />
  </Group>
{:else if section === "details"}
  <Group label="Details" active>
    <Field
      label="My role"
      name="role"
      placeholder="Design and code"
      value={post.role ?? ""}
      maxlength={WORK_ROLE_LIMIT_CHARS}
      problem={problem("role")}
      onchange={(role) => set("role", { role: role || undefined })}
    />
    <Field
      label="Result"
      name="result"
      placeholder="Used by 2,000 people"
      value={post.result ?? ""}
      maxlength={WORK_RESULT_LIMIT_CHARS}
      problem={problem("result")}
      onchange={(val) => set("result", { result: val || undefined })}
    />
    <WorkCredits
      credits={post.credits}
      {problem}
      onchange={(name, credits) => set(name, { credits })}
    />
  </Group>
{/if}
