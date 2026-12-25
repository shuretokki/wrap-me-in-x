<script lang="ts">
  import {
    closePicture,
    openPicture,
    wholePicture,
  } from "#boundary/picture-file.ts";
  import { linkLabel } from "#lib/content/links.ts";
  import { readPlayer } from "#lib/content/player.ts";
  import { postName } from "#lib/content/post-name.ts";
  import type { Picture, Work } from "#lib/content/schema.ts";
  import {
    WORK_RESULT_LIMIT_CHARS,
    WORK_ROLE_LIMIT_CHARS,
  } from "#lib/content/work-fields.ts";
  import { MAX_PINNED } from "#lib/content/work-order.ts";
  import AddMenu from "./AddMenu.svelte";
  import { blank, isBlank } from "./blank";
  import Chips from "./Chips.svelte";
  import Choice from "./Choice.svelte";
  import DateField from "./DateField.svelte";
  import type { Draft } from "./draft.svelte";
  import Field from "./Field.svelte";
  import { filled } from "./filled";
  import Group from "./Group.svelte";
  import type { Section } from "./groups";
  import LinkList from "./LinkList.svelte";
  import { pictureKeys } from "./picture-keys";
  import PicturePicker from "./PicturePicker.svelte";
  import { showNames } from "./presets";
  import SectionName from "./SectionName.svelte";
  import Switch from "./Switch.svelte";
  import ThreadGroup from "./ThreadGroup.svelte";
  import WorkCredits from "./WorkCredits.svelte";
  interface Props {
    draft: Draft;
    problems: Map<string, string>;
    section: Section["id"];
    /** Position of a post in this panel. */
    idx: number;
    stepToFix: number | undefined;
    onmark: (idx: number) => void;
    onnote: (focus: boolean) => Promise<void>;
  }
  const PICTURE_PX = 1536;
  const MAX = { pictures: 12, links: 6 };
  const shapes = [
    ["Whole", "whole"],
    ["Wide", 1.5],
    ["Square", 1],
    ["Tall", 0.75],
  ] as const;
  const siteWide = [["site", "Same as others"], ...showNames] as const;
  const options = [
    { id: "project", text: "Project", glyph: "briefcase" },
    { id: "note", text: "Note", glyph: "file" },
    { id: "compare", text: "Before and after", glyph: "image" },
  ] as const;
  let {
    draft,
    problems,
    section = $bindable(),
    idx = $bindable(),
    stepToFix,
    onmark,
    onnote,
  }: Props = $props();
  const work = $derived(draft.docs.work);
  const post = $derived(work[idx]);
  const pins = $derived(work.filter(({ pinned }) => pinned === true));
  const pinFull = $derived(
    post?.pinned !== true && pins.length >= MAX_PINNED,
  );
  const storedPlayer: unknown = $derived(post?.player);
  const player = $derived(readPlayer(storedPlayer));
  const playerAddress = $derived(
    typeof storedPlayer === "string" ? storedPlayer : "",
  );
  let picked = $state(0);
  let files = $state<HTMLInputElement>();
  let trouble = $state<string>();
  let noteAdded = false;
  const at = $derived(
    Math.min(picked, Math.max(0, (post?.pictures.length ?? 0) - 1)),
  );
  const keys = $derived(pictureKeys(post?.pictures ?? []));
  const problem = (name: string) => problems.get(`work.${idx}.${name}`);
  const broken = (i: number) =>
    [...problems.keys()].some((key) => key.startsWith(`work.${i}.`));

  function pick(next: number) {
    idx = next;
    picked = 0;
    onmark(next);
  }

  function set(name: string, next: Partial<Work>) {
    draft.change(`work.${post?.id}.${name}`, {
      work: work.map((el, i) => (i === idx ? { ...el, ...next } : el)),
    });
  }

  async function addPost(id: (typeof options)[number]["id"]) {
    const project = id === "project";
    const compare = id === "compare";
    const entry: Work = {
      id: crypto.randomUUID(),
      title: project ? "New post" : undefined,
      text: project ? "Say what it is in a sentence or two." : "",
      pictures: compare ? [blank, blank] : project ? [blank] : [],
      compare: compare || undefined,
      links: [],
      credits: [],
    };
    draft.change("work.add!", { work: [entry, ...work] });
    noteAdded = id === "note";
    pick(0);
  }

  function closeMenu(e: Event) {
    if (noteAdded) {
      const focus = matchMedia("(pointer: fine)").matches;
      if (focus) {
        e.preventDefault();
      }
      void onnote(focus);
    }
    noteAdded = false;
  }

  function remove() {
    draft.change("work.remove!", {
      work: work.filter((_, i) => i !== idx),
    });
    idx = Math.max(0, idx - 1);
  }

  async function addPictures(input: HTMLInputElement) {
    const id = post?.id;
    const chosen = [...(input.files ?? [])];
    input.value = "";
    const added: Array<Picture> = [];
    trouble = undefined;
    // one at a time, because phones run out of memory with many.
    for (const file of chosen.slice(0, MAX.pictures)) {
      const res = await openPicture(file).andThen(({ src }) =>
        wholePicture(src, PICTURE_PX).andTee(() => closePicture(src)),
      );
      if (res.isOk()) {
        added.push(res.value);
      } else {
        trouble = res.error;
      }
    }
    const target = draft.docs.work.find((el) => el.id === id);
    if (target === undefined || added.length === 0) {
      return;
    }
    const first = target.pictures.findIndex(isBlank);
    const pictures = target.pictures.map((el) =>
      isBlank(el) ? (added.shift() ?? el) : el,
    );
    const next = [...pictures, ...added].slice(0, MAX.pictures);
    draft.change("work.pictures!", {
      work: draft.docs.work.map((el) =>
        el.id === id ? { ...el, pictures: next } : el,
      ),
    });
    picked = first < 0 ? pictures.length : first;
  }
</script>

<SectionName
  value={draft.docs.profile.workLabel ?? ""}
  active={section === "text"}
  problem={problems.get("profile.workLabel")}
  onchange={(val) =>
    draft.change("profile.workLabel", {
      profile: {
        ...draft.docs.profile,
        workLabel: val || undefined,
      },
    })}
/>
<Chips
  name="Posts"
  careful
  {idx}
  onpick={pick}
  onorder={(order) => {
    draft.change("work.order!", {
      work: order.flatMap((from) => work[from] ?? []),
    });
    pick(order.indexOf(idx));
  }}
  onremove={remove}
  chips={work.map((entry, i) => ({
    id: entry.id,
    src: entry.pictures.find((el) => !isBlank(el))?.src,
    label: postName(entry),
    broken: broken(i),
  }))}
>
  {#snippet add()}
    <AddMenu
      label="Add post"
      {options}
      onadd={addPost}
      onclose={closeMenu}
    />
  {/snippet}
</Chips>
{#if post === undefined}
  <p>Add your first piece of work.</p>
{:else}
  <Group label="Text" active={section === "text"}>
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
    {#if post.pinned || post.role || post.result}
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
    {/if}
  </Group>
  {#key post.id}<ThreadGroup
      {post}
      {work}
      group={section}
      {stepToFix}
      {problem}
      {set}
      onedit={() => {
        section = "thread";
      }}
    />{/key}
  <Group label="Video or sound" active={section === "player"}>
    <Field
      label="Address"
      name="player"
      type="url"
      hint="YouTube, Vimeo, Spotify or SoundCloud."
      value={playerAddress}
      problem={problem("player")}
      onchange={(val) =>
        set("player", { player: val.trim() || undefined })}
    />
    {#if storedPlayer !== undefined && typeof storedPlayer !== "string"}
      <button
        class="clear"
        type="button"
        onclick={() => set("player!", { player: undefined })}
      >
        Clear address
      </button>
    {/if}
    {#if player !== undefined}<p>Found {player.service}.</p>{/if}
  </Group>
  <Group label="Pictures" active={section === "pictures"}>
    {#if post.pictures.length === 2}
      <Switch
        label="Before and after"
        name="compare"
        checked={post.compare === true}
        problem={problem("compare")}
        onchange={(compare) => set("compare!", { compare })}
      />
    {/if}
    <input
      bind:this={files}
      class="visually-hidden"
      type="file"
      accept="image/*"
      multiple
      tabindex="-1"
      aria-hidden="true"
      onchange={(e) => void addPictures(e.currentTarget)}
    />
    <Chips
      name="Pictures"
      idx={at}
      onpick={(i) => {
        picked = i;
      }}
      onadd={() => files?.click()}
      onorder={(order) => {
        set("pictures!", {
          pictures: order.flatMap((from) => post.pictures[from] ?? []),
        });
        picked = order.indexOf(at);
      }}
      onremove={() =>
        set("pictures!", {
          pictures: post.pictures.filter((_, i) => i !== at),
        })}
      chips={post.pictures.map(({ src }, i) => ({
        id: keys[i] ?? String(i),
        src: src === blank.src ? undefined : src,
        label: i === 0 ? "Cover" : String(i + 1),
      }))}
    />
    {#if trouble !== undefined}<p role="alert">{trouble}</p>{/if}
    {const picture = $derived(post.pictures[at])}
    {#if picture !== undefined}
      {#key `${post.id}${at}`}
        <PicturePicker
          label={at === 0 ? "Cover" : `Picture ${at + 1}`}
          picture={isBlank(picture) ? undefined : picture}
          {shapes}
          maxWidth={PICTURE_PX}
          onchange={(next) =>
            set("pictures!", {
              pictures: post.pictures.map((el, i) =>
                i === at ? next : el,
              ),
            })}
        />
      {/key}
    {/if}
    <Choice
      label="Start with"
      name="post-shows"
      options={siteWide}
      value={post.shows ?? "site"}
      onchange={(id) =>
        set("shows", { shows: id === "site" ? undefined : id })}
    />
  </Group>
  <Group label="Links" active={section === "links"}>
    <LinkList
      links={post.links}
      max={MAX.links}
      name="link"
      guess={(url) => linkLabel({ url, label: undefined })}
      {problem}
      onchange={(name, links) =>
        set(name, {
          links: links.map(({ url, label }) => ({ url, label })),
        })}
    />
  </Group>
  <Group label="Credits" active={section === "credits"}>
    <WorkCredits
      credits={post.credits}
      {problem}
      onchange={(name, credits) => set(name, { credits })}
    />
  </Group>
{/if}

<style>
  .clear {
    justify-self: start;
    min-block-size: var(--touch-size);
    color: var(--color-soft);
  }
</style>
