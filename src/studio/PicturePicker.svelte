<script lang="ts">
  import Choice from "./Choice.svelte";
  import Cropper from "svelte-easy-crop";
  import {
    closePicture,
    cropPicture,
    openPicture,
  } from "../boundary/picture-file";
  import type { CropArea } from "../boundary/picture-file";
  import { onDestroy, tick } from "svelte";
  import type { Picture } from "../lib/content/schema";
  import Glyph from "./Glyph.svelte";
  import RangeField from "./RangeField.svelte";

  interface Props {
    label: string;
    /** Piece of a page that this picture belongs to. */
    name?: string;
    picture: Picture | undefined;
    /** Shapes to cut to, first one first. "whole" keeps all of it. */
    shapes: ReadonlyArray<readonly [string, number | "whole"]>;
    maxWidth: number;
    onchange: (picture: Picture) => void;
    /** Shows a button that takes this picture away. */
    onremove?: () => void;
    onfocus?: () => void;
  }

  type Opened = Pick<Picture, "src" | "width" | "height">;

  const FALLBACK_RATIO = 1.5;
  const MAX_ZOOM = 4;
  const STEP_PX = 12;
  let {
    label,
    name,
    picture,
    shapes,
    maxWidth,
    onchange,
    onremove,
    onfocus = () => {},
  }: Props = $props();
  const uid = $props.id();
  let input: HTMLInputElement;
  let original = $state.raw<Opened>();
  /** Whole picture behind our current one, kept for another try. */
  let source: Opened | undefined;
  let tile = $state<HTMLButtonElement>();
  let crops = $state<HTMLElement>();
  let adjusting = $state(false);
  let dropping = $state(false);
  let problem = $state<string>();
  let shape = $state(0);
  /** Width divided by height of our frame. */
  const aspect = $derived.by(() => {
    const val = shapes[shape]?.[1] ?? 1;
    const all = original ?? picture;
    if (val !== "whole") {
      return val;
    }
    return all === undefined ? FALLBACK_RATIO : all.width / all.height;
  });
  const shown = $derived(
    picture === undefined ? aspect : picture.width / picture.height,
  );
  let crop = $state({ x: 0, y: 0 });
  let zoom = $state(1);
  const frame = $state({ width: 0, height: 0 });
  // our frame fills its box, and a picture always covers our frame.
  const cut = $derived.by(() => {
    const height = Math.min(frame.height, frame.width / aspect);
    return { width: height * aspect, height };
  });
  const cover = $derived.by(() => {
    if (original === undefined || frame.width === 0) {
      return 1;
    }
    const fit = Math.min(
      frame.width / original.width,
      frame.height / original.height,
    );
    return Math.max(
      cut.width / (original.width * fit),
      cut.height / (original.height * fit),
    );
  });
  let area: CropArea | undefined;
  let gone = false;

  async function adjust(next: Opened) {
    original = next;
    crop = { x: 0, y: 0 };
    area = undefined;
    adjusting = true;
    await tick();
    zoom = cover;
    crops?.querySelector<HTMLElement>("[tabindex]")?.focus();
  }

  async function reshape(next: number) {
    shape = next;
    crop = { x: 0, y: 0 };
    await tick();
    zoom = cover;
  }

  async function take(file: File | undefined) {
    if (file === undefined) {
      return;
    }
    const res = await openPicture(file);
    if (gone) {
      closePicture(res.unwrapOr(undefined)?.src);
      return;
    }
    input.value = "";
    problem = res.isErr() ? res.error : undefined;
    if (res.isOk()) {
      await adjust(res.value);
    }
  }

  async function leave(kept: Opened | undefined) {
    for (const el of new Set([original, source])) {
      if (el !== kept) {
        closePicture(el?.src);
      }
    }
    source = kept;
    adjusting = false;
    await tick();
    tile?.focus();
  }

  async function finish() {
    if (original === undefined || area === undefined) {
      return;
    }
    const res = await cropPicture(original.src, area, maxWidth);
    if (gone) {
      return;
    }
    problem = res.isErr() ? res.error : undefined;
    if (res.isOk()) {
      onchange(res.value);
      await leave(original);
    }
  }

  function nudge(e: KeyboardEvent) {
    const [x, y] =
      {
        ArrowLeft: [STEP_PX, 0],
        ArrowRight: [-STEP_PX, 0],
        ArrowUp: [0, STEP_PX],
        ArrowDown: [0, -STEP_PX],
      }[e.key] ?? [];
    if (x !== undefined && y !== undefined) {
      e.preventDefault();
      crop = { x: crop.x + x, y: crop.y + y };
    }
  }

  function steer(el: HTMLElement) {
    el.addEventListener("keydown", nudge);
    return () => el.removeEventListener("keydown", nudge);
  }

  onDestroy(() => {
    gone = true;
    closePicture(original?.src);
    closePicture(source?.src);
  });

  function drop(e: DragEvent) {
    e.preventDefault();
    dropping = false;
    void take(e.dataTransfer?.files[0]);
  }
</script>

<div
  class="picker"
  role="group"
  aria-labelledby={`${uid}-label`}
  style:--picture-aspect={shown}
>
  <h3 id={`${uid}-label`}>{label}</h3>
  <input
    bind:this={input}
    class="visually-hidden"
    type="file"
    accept="image/*"
    tabindex="-1"
    aria-hidden="true"
    onchange={(e) => void take(e.currentTarget.files?.[0])}
  />
  {#if adjusting && original !== undefined}
    <div
      bind:this={crops}
      class="crop"
      role="group"
      aria-label="Position. Move it with arrow keys."
      data-adjusting
      {@attach steer}
      bind:clientWidth={frame.width}
      bind:clientHeight={frame.height}
    >
      <Cropper
        image={original.src}
        cropSize={cut}
        minZoom={cover}
        bind:crop
        bind:zoom
        {aspect}
        maxZoom={cover * MAX_ZOOM}
        showGrid={false}
        tabindex={0}
        oncropcomplete={({ percent }) => {
          area = percent;
        }}
      />
    </div>
    {#if shapes.length > 1}
      <Choice
        label="Shape"
        name={`${uid}-shape`}
        options={shapes.map(([text], i) => [String(i), text])}
        value={String(shape)}
        onchange={(val) => void reshape(Number(val))}
      />
    {/if}
    <p>Drag to move. Pinch or slide to zoom.</p>
    <RangeField
      label="Zoom"
      min={1}
      max={MAX_ZOOM}
      step={0.05}
      value={zoom / cover}
      onchange={(val) => {
        zoom = val * cover;
      }}
    />
    <div class="answers">
      <button type="button" onclick={() => void leave(source)}
        >Cancel</button
      >
      <button class="main notched" type="button" onclick={finish}>
        Use picture
      </button>
    </div>
  {:else}
    <div class="row">
      <button
        bind:this={tile}
        data-field={name}
        class={["tile", { dropping, empty: picture === undefined }]}
        type="button"
        aria-label={`${picture === undefined ? "Add" : "Change"} ${label.toLowerCase()}`}
        {onfocus}
        onclick={() => input.click()}
        ondragover={(e) => {
          e.preventDefault();
          dropping = true;
        }}
        ondragleave={() => {
          dropping = false;
        }}
        ondrop={drop}
      >
        {#if picture === undefined}
          <Glyph name="image" />
        {:else}
          <img src={picture.src} alt="" />
        {/if}
      </button>
      <div class="actions">
        <button type="button" onclick={() => input.click()}>
          <Glyph name="image" />
          {picture === undefined ? "Add" : "Change"}
        </button>
        {#if picture !== undefined}
          <button
            type="button"
            onclick={() => void adjust(source ?? picture)}
          >
            <Glyph name="adjust" /> Adjust
          </button>
          {#if onremove !== undefined}
            <button type="button" onclick={onremove}>
              <Glyph name="trash" /> Remove
            </button>
          {/if}
        {/if}
      </div>
    </div>
  {/if}
  {#if problem !== undefined}
    <p class="problem" role="alert">{problem}</p>
  {/if}
</div>

<style>
  .picker {
    display: grid;
    gap: var(--space-2);
    min-inline-size: 0;
  }

  h3 {
    margin: 0;
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  .tile {
    position: relative;
    overflow: hidden;
    inline-size: min(
      100%,
      calc(var(--picker-height) * var(--picture-aspect))
    );
    aspect-ratio: var(--picture-aspect);
    background: var(--color-raised);
  }

  .tile img {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }

  .empty {
    display: grid;
    place-items: center;
    border: var(--line-width) dashed var(--color-soft);
  }

  .dropping {
    outline: var(--focus-width) solid var(--color-accent);
    outline-offset: var(--line-width);
  }

  .row {
    display: grid;
    justify-items: start;
    gap: var(--space-1);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .actions button {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-block-size: var(--touch-size);
    padding-inline-end: var(--space-3);
    font-weight: 600;
  }

  .crop {
    position: relative;
    block-size: var(--crop-height);
    background: var(--color-raised);
  }

  p {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  .problem {
    color: var(--color-problem);
  }

  .answers {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-3);
  }

  .answers button {
    min-block-size: var(--touch-size);
    padding-inline: var(--space-4);
  }

  .main {
    background: var(--color-ink);
    color: var(--color-page);
    font-weight: 600;
  }
</style>
