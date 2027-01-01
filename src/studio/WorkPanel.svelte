<script lang="ts">
  import { tick } from "svelte";
  import {
    dragHandle,
    dragHandleZone,
    TRIGGERS,
  } from "svelte-dnd-action";
  import type { DndEvent } from "svelte-dnd-action";
  import { flip } from "svelte/animate";
  import { fromAction } from "svelte/attachments";
  import { prefersReducedMotion } from "svelte/motion";
  import { postName } from "#lib/content/post-name.ts";
  import type { Work } from "#lib/content/schema.ts";
  import { isBlank } from "./blank";
  import type { Chip } from "./chip";
  import type { Draft } from "./draft.svelte";
  import Empty from "./Empty.svelte";
  import Field from "./Field.svelte";
  import Glyph from "./Glyph.svelte";

  const MOVE_MS = 160;
  let {
    draft,
    problems,
    onopen,
  }: {
    draft: Draft;
    problems: Map<string, string>;
    onopen: (id: string) => void;
  } = $props();
  let list = $state<HTMLUListElement>();
  let dragged = $state.raw<Array<Chip>>();
  const work = $derived(draft.docs.work);
  const posts = $derived(new Map(work.map((post) => [post.id, post])));
  const rows = $derived(
    work.map((post, i) => ({
      id: post.id,
      src: post.pictures.find((pic) => !isBlank(pic))?.src,
      label: postName(post),
      broken: [...problems.keys()].some((key) =>
        key.startsWith(`work.${i}.`),
      ),
    })),
  );
  const shown = $derived(dragged ?? rows);
  const flipDurationMs = $derived(
    prefersReducedMotion.current ? 0 : MOVE_MS,
  );

  function kind(post: Work | undefined): {
    name: string;
    icon: "image" | "file" | "briefcase";
  } {
    if (post?.compare === true) {
      return { name: "Before and after", icon: "image" };
    }
    if (!post?.title?.trim() && !post?.steps?.length) {
      return { name: "Note", icon: "file" };
    }
    const name = post?.steps?.length
      ? "Project with a thread"
      : "Project";
    return { name, icon: "briefcase" };
  }

  function drop({ detail }: CustomEvent<DndEvent<Chip>>) {
    dragged = undefined;
    const ids = new Set(detail.items.map(({ id }) => id));
    if (
      detail.items.length !== work.length ||
      work.some(({ id }) => !ids.has(id))
    ) {
      return;
    }
    const next = detail.items.flatMap(({ id }) => posts.get(id) ?? []);
    if (next.some((post, i) => post.id !== work[i]?.id)) {
      draft.change("work.order!", { work: next });
    }
  }

  async function drag({ detail }: CustomEvent<DndEvent<Chip>>) {
    if (detail.info.trigger !== TRIGGERS.DRAG_STOPPED) {
      dragged = detail.items;
      return;
    }
    dragged = undefined;
    await tick();
    const id = CSS.escape(String(detail.info.id));
    list?.querySelector<HTMLElement>(`[data-reorder="${id}"]`)?.focus();
  }
</script>

<Field
  label="Section name"
  name="work-label"
  placeholder="Work"
  maxlength={20}
  value={draft.docs.profile.workLabel ?? ""}
  problem={problems.get("profile.workLabel")}
  onchange={(val) =>
    draft.change("profile.workLabel", {
      profile: { ...draft.docs.profile, workLabel: val || undefined },
    })}
/>
{#if work.length === 0}
  <Empty title="No posts yet" note="Add your first piece of work." />
{:else}
  <ul
    bind:this={list}
    aria-label="Posts"
    {@attach fromAction(dragHandleZone, () => ({
      items: shown,
      flipDurationMs,
      type: "Posts",
      dropTargetStyle: {},
      dragDisabled: work.length < 2,
    }))}
    onconsider={drag}
    onfinalize={drop}
  >
    {#each shown as row (row.id)}
      {const post = $derived(posts.get(row.id))}
      {const type = $derived(kind(post))}
      <li
        aria-label={row.label}
        animate:flip={{ duration: flipDurationMs }}
      >
        <button
          type="button"
          class="post studio-feedback"
          data-settings-post={row.id}
          aria-label={row.label}
          aria-describedby={`post-kind-${row.id}`}
          onclick={() => onopen(row.id)}
        >
          <span class="lead">
            {#if row.src === undefined}
              <Glyph name={type.icon} />
            {:else}
              <img src={row.src} alt="" draggable="false" />
            {/if}
          </span>
          <span class="words">
            <strong>{row.label}</strong>
            <small id={`post-kind-${row.id}`}>
              {type.name}{post?.hidden ? " · Hidden" : ""}
              {post?.pinned ? " · Pinned" : ""}
              {#if row.broken}<span class="visually-hidden">
                  Needs a fix
                </span>{/if}
            </small>
          </span>
          <span class="go"><Glyph name="chevron" /></span>
        </button>
        {#if work.length > 1}
          <span
            role="button"
            tabindex="0"
            class="handle studio-feedback"
            data-reorder={row.id}
            aria-label={`Reorder ${row.label}`}
            {@attach fromAction(dragHandle)}
            ><span aria-hidden="true">⠿</span></span
          >
        {/if}
      </li>
    {/each}
  </ul>
{/if}

<style>
  li {
    display: flex;
    align-items: center;
  }

  li + li {
    border-block-start: var(--line-width) solid var(--color-line);
  }

  .post {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--space-3);
    min-inline-size: 0;
    min-block-size: var(--frame-section-row-height);
    padding-block: var(--space-2);
    background: var(--interaction-color, transparent);
    text-align: start;
  }

  .lead {
    display: grid;
    flex: none;
    place-items: center;
    overflow: clip;
    inline-size: var(--tile-height);
    block-size: var(--tile-height);
    border-radius: var(--space-4);
    background: var(--color-raised);
  }

  img {
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }

  .words {
    flex: 1;
    min-inline-size: 0;
    overflow-wrap: anywhere;
  }

  strong {
    font-weight: 600;
  }

  small {
    display: block;
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  .go {
    --glyph-size: var(--small-glyph-size);

    display: grid;
    color: var(--color-soft);
    rotate: -90deg;
  }

  .handle {
    display: grid;
    flex: none;
    place-items: center;
    inline-size: var(--touch-size);
    block-size: var(--touch-size);
    border-radius: var(--corner-control);
    background: var(--interaction-color, transparent);
    color: var(--color-soft);
    touch-action: none;
  }
</style>
