<script lang="ts">
  import {
    closePicture,
    openPicture,
    wholePicture,
  } from "../boundary/picture-file";
  import { linkLabel } from "../lib/content/links";
  import type { Picture, Work } from "../lib/content/schema";
  import { blank, isBlank } from "./blank";
  import Chips from "./Chips.svelte";
  import type { Draft } from "./draft.svelte";
  import Field from "./Field.svelte";
  import Group from "./Group.svelte";
  import Moves from "./Moves.svelte";
  import PicturePicker from "./PicturePicker.svelte";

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
  let picked = $state(0);
  let files = $state<HTMLInputElement>();
  let trouble = $state<string>();
  const at = $derived(
    Math.min(picked, Math.max(0, (post?.pictures.length ?? 0) - 1)),
  );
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

  function put<T>(list: Array<T>, i: number, next: Partial<T>) {
    return list.map((el, k) => (k === i ? { ...el, ...next } : el));
  }

  function shift<T>(list: Array<T>, i: number, by: number) {
    const next = [...list];
    next.splice(i + by, 0, ...next.splice(i, 1));
    return next;
  }

  function add() {
    const entry: Work = {
      id: crypto.randomUUID(),
      title: "New post",
      text: "Say what it is in a sentence or two.",
      date: String(new Date().getFullYear()),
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

<Chips
  name="Posts"
  {idx}
  onpick={pick}
  onadd={add}
  chips={work.map(({ id, title, pictures }, i) => ({
    key: id,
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
    <Field
      label="When"
      name="date"
      hint="Optional. A year is enough."
      value={post.date ?? ""}
      problem={problem("date")}
      onchange={(date) => set("date", { date: date || undefined })}
    />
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
      chips={post.pictures.map(({ src }, i) => ({
        key: `${i}${src.slice(-24)}`,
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
          aspect={1.5}
          maxWidth={PICTURE_PX}
          onchange={(next) =>
            set("pictures!", {
              pictures: post.pictures.map((el, i) =>
                i === at ? next : el,
              ),
            })}
        />
      {/key}
      <Moves
        idx={at}
        total={post.pictures.length}
        onmove={(by) => {
          set("pictures!", { pictures: shift(post.pictures, at, by) });
          picked = at + by;
        }}
        onremove={() =>
          set("pictures!", {
            pictures: post.pictures.filter((_, i) => i !== at),
          })}
      />
    {/if}
  </Group>
  <Group label="Links" active={group === "links"}>
    {#each post.links as link, i (i)}
      <div class="row">
        <Field
          label={`Link ${i + 1}`}
          name={`link-${i}`}
          type="url"
          placeholder="https://"
          value={link.url}
          problem={problem(`links.${i}.url`)}
          onchange={(url) =>
            set(`links.${i}.url`, {
              links: put(post.links, i, { url }),
            })}
        />
        <Field
          label="Button text"
          name={`link-label-${i}`}
          placeholder={URL.canParse(link.url)
            ? linkLabel({ url: link.url, label: undefined })
            : "View"}
          value={link.label ?? ""}
          onchange={(val) =>
            set(`links.${i}.label`, {
              links: put(post.links, i, { label: val || undefined }),
            })}
        />
        <button
          class="remove"
          type="button"
          onclick={() =>
            set("links!", {
              links: post.links.filter((_, k) => k !== i),
            })}>Remove link</button
        >
      </div>
    {/each}
    {#if post.links.length < MAX.links}
      <button
        class="more"
        type="button"
        onclick={() =>
          set("links!", {
            links: [...post.links, { url: "", label: undefined }],
          })}>Add a link</button
      >
    {/if}
  </Group>
  <Group label="Credits" active={group === "credits"}>
    <datalist id="credit-names">
      {#each roles as role (role)}<option value={role}></option>{/each}
    </datalist>
    {#each post.credits as credit, i (i)}
      <div class="row pair">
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
        <button
          class="remove"
          type="button"
          onclick={() =>
            set("credits!", {
              credits: post.credits.filter((_, k) => k !== i),
            })}>Remove</button
        >
      </div>
    {/each}
    {#if post.credits.length < MAX.credits}
      <button
        class="more"
        type="button"
        onclick={() =>
          set("credits!", {
            credits: [
              ...post.credits,
              {
                label: roles[post.credits.length] ?? "Role",
                value: "",
              },
            ],
          })}>Add a credit</button
      >
    {/if}
  </Group>
  <Group label="Arrange" active={group === "arrange"}>
    <Moves
      {idx}
      total={work.length}
      onmove={(by) => {
        draft.change("work.order!", { work: shift(work, idx, by) });
        pick(idx + by);
      }}
      onremove={remove}
    />
    <Field
      label="Name of this section"
      name="work-label"
      placeholder="Work"
      hint="Such as Projects, Writing or Music."
      value={draft.docs.profile.workLabel ?? ""}
      problem={problems.get("profile.workLabel")}
      onchange={(val) =>
        draft.change("profile.workLabel", {
          profile: {
            ...draft.docs.profile,
            workLabel: val || undefined,
          },
        })}
    />
  </Group>
{/if}

<style>
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
    border-block-end: var(--line-width) solid var(--color-line);
    padding-block-end: var(--space-2);
  }

  .pair {
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    align-items: start;
  }

  .more,
  .remove {
    justify-self: start;
    min-block-size: var(--touch-size);
    font-weight: 600;
  }

  .more {
    color: var(--color-accent);
  }

  .remove {
    color: var(--color-problem);
  }
</style>
