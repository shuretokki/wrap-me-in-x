<script lang="ts">
  import {
    closePicture,
    openPicture,
    wholePicture,
  } from "../boundary/picture-file";
  import { linkLabel } from "../lib/content/links";
  import {
    WORK_RESULT_LIMIT_CHARS,
    WORK_ROLE_LIMIT_CHARS,
  } from "../lib/content/schema";
  import { readPlayer } from "../lib/content/player";
  import type { Picture, Work } from "../lib/content/schema";
  import { MAX_PINNED } from "../lib/content/work-order";
  import AddRow from "./AddRow.svelte";
  import { blank, isBlank } from "./blank";
  import Chips from "./Chips.svelte";
  import Choice from "./Choice.svelte";
  import type { Draft } from "./draft.svelte";
  import DateField from "./DateField.svelte";
  import EditRow from "./EditRow.svelte";
  import Field from "./Field.svelte";
  import Group from "./Group.svelte";
  import { pictureKeys } from "./picture-keys";
  import LinkList from "./LinkList.svelte";
  import PicturePicker from "./PicturePicker.svelte";
  import { showNames } from "./presets";
  import { put } from "./put";
  import SectionName from "./SectionName.svelte";
  import Switch from "./Switch.svelte";

  interface Props {
    draft: Draft;
    problems: Map<string, string>;
    group: string;
    /** Position of a post in this panel. */
    idx: number;
    onmark: (idx: number) => void;
  }

  const PICTURE_PX = 1536;
  const MAX = { pictures: 12, links: 6, credits: 8 };
  const shapes = [
    ["Whole", "whole"],
    ["Wide", 1.5],
    ["Square", 1],
    ["Tall", 0.75],
  ] as const;
  const siteWide = [["site", "Same as others"], ...showNames] as const;
  const roles = [
    "Client",
    "Role",
    "With",
    "Tools",
    "Materials",
    "Published in",
  ];

  let {
    draft,
    problems,
    group,
    idx = $bindable(),
    onmark,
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

  function add() {
    const entry: Work = {
      id: crypto.randomUUID(),
      title: "New post",
      text: "Say what it is in a sentence or two.",
      pictures: [blank],
      links: [],
      credits: [],
    };
    draft.change("work.add!", { work: [entry, ...work] });
    pick(0);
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
    const kept = target.pictures.filter((el) => !isBlank(el));
    const pictures = [...kept, ...added].slice(0, MAX.pictures);
    draft.change("work.pictures!", {
      work: draft.docs.work.map((el) =>
        el.id === id ? { ...el, pictures } : el,
      ),
    });
    picked = kept.length;
  }
</script>

<SectionName
  value={draft.docs.profile.workLabel ?? ""}
  active={group === "text"}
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
  onadd={add}
  onorder={(order) => {
    draft.change("work.order!", {
      work: order.flatMap((from) => work[from] ?? []),
    });
    pick(order.indexOf(idx));
  }}
  onremove={remove}
  chips={work.map(({ id, title, pictures }, i) => ({
    id,
    src: pictures.find((el) => !isBlank(el))?.src,
    label: title,
    broken: broken(i),
  }))}
/>
{#if post === undefined}
  <p>Add your first piece of work.</p>
{:else}
  <Group label="Text" active={group === "text"}>
    <Field
      label="Title"
      name="title"
      value={post.title}
      problem={problem("title")}
      onchange={(title) => set("title", { title })}
    />
    <Field
      label="About it"
      name="text"
      long
      value={post.text ?? ""}
      problem={problem("text")}
      onchange={(text) => set("text", { text: text || undefined })}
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
  <Group label="Video or sound" active={group === "player"}>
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
  <Group label="Pictures" active={group === "pictures"}>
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
  <Group label="Links" active={group === "links"}>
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
  <Group label="Credits" active={group === "credits"}>
    <datalist id="credit-names">
      {#each roles as role (role)}<option value={role}></option>{/each}
    </datalist>
    {#each post.credits as credit, i (i)}
      <EditRow
        remove={`Remove credit ${i + 1}`}
        onremove={() =>
          set("credits!", {
            credits: post.credits.filter((_, k) => k !== i),
          })}
      >
        <Field
          label="What"
          name={`credit-${i}`}
          list="credit-names"
          placeholder="Role"
          value={credit.label}
          problem={problem(`credits.${i}.label`)}
          onchange={(label) =>
            set(`credits.${i}.label`, {
              credits: put(post.credits, i, { label }),
            })}
        />
        <Field
          label="Who or which"
          name={`credit-value-${i}`}
          placeholder="Art direction"
          value={credit.value}
          problem={problem(`credits.${i}.value`)}
          onchange={(value) =>
            set(`credits.${i}.value`, {
              credits: put(post.credits, i, { value }),
            })}
        />
      </EditRow>
    {/each}
    {#if post.credits.length < MAX.credits}
      <AddRow
        text="Add credit"
        onadd={() =>
          set("credits!", {
            credits: [
              ...post.credits,
              {
                label: roles[post.credits.length] ?? "Role",
                value: "",
              },
            ],
          })}
      />
    {/if}
  </Group>
{/if}

<style>
  .clear {
    justify-self: start;
    min-block-size: var(--touch-size);
    color: var(--color-soft);
  }
</style>
