<script lang="ts">
  import {
    closePicture,
    openPicture,
    wholePicture,
  } from "#boundary/picture-file.ts";
  import { readPlayer } from "#lib/content/player.ts";
  import type { Picture, Work } from "#lib/content/schema.ts";
  import { blank, isBlank } from "./blank";
  import Chips from "./Chips.svelte";
  import Choice from "./Choice.svelte";
  import type { Draft } from "./draft.svelte";
  import Field from "./Field.svelte";
  import Group from "./Group.svelte";
  import { pictureKeys } from "./picture-keys";
  import PicturePicker from "./PicturePicker.svelte";
  import { showNames } from "./presets";
  import Switch from "./Switch.svelte";

  const PICTURE_PX = 1536;
  const MAX_PICTURES = 12;
  const shapes: ReadonlyArray<readonly [string, number | "whole"]> = [
    ["Whole", "whole"],
    ["Wide", 1.5],
    ["Square", 1],
    ["Tall", 0.75],
  ];
  const siteWide: ReadonlyArray<
    readonly ["site" | NonNullable<Work["shows"]>, string]
  > = [["site", "Same as others"], ...showNames];
  let {
    draft,
    post,
    problem,
    set,
  }: {
    draft: Draft;
    post: Work;
    problem: (name: string) => string | undefined;
    set: (name: string, patch: Partial<Work>) => void;
  } = $props();

  const storedPlayer = $derived(post.player);
  const player = $derived(readPlayer(storedPlayer));
  const playerAddress = $derived(
    typeof storedPlayer === "string" ? storedPlayer : "",
  );
  let picked = $state(0);
  let files = $state<HTMLInputElement>();
  let trouble = $state<string>();
  const at = $derived(
    Math.min(picked, Math.max(0, post.pictures.length - 1)),
  );
  const keys = $derived(pictureKeys(post.pictures));

  async function addPictures(input: HTMLInputElement) {
    const id = post.id;
    const chosen = [...(input.files ?? [])];
    input.value = "";
    const added: Array<Picture> = [];
    trouble = undefined;
    // one at a time, because phones run out of memory with many.
    for (const file of chosen.slice(0, MAX_PICTURES)) {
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
    const next = [...pictures, ...added].slice(0, MAX_PICTURES);
    draft.change("work.pictures!", {
      work: draft.docs.work.map((el) =>
        el.id === id ? { ...el, pictures: next } : el,
      ),
    });
    picked = first < 0 ? pictures.length : first;
  }
</script>

<Group label="Media" active>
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
    {#key at}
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
  <Field
    label="Video or sound"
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
      >Clear address</button
    >
  {/if}
  {#if player !== undefined}<p>Found {player.service}.</p>{/if}
  {#if post.pictures.length === 2 || problem("compare") !== undefined}
    <Switch
      label="Before and after"
      name="compare"
      checked={post.compare === true}
      problem={problem("compare")}
      onchange={(compare) => set("compare!", { compare })}
    />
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

<style>
  .clear {
    justify-self: start;
    min-block-size: var(--touch-size);
    color: var(--color-soft);
  }
</style>
