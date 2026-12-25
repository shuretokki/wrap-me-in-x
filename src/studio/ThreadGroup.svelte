<script lang="ts">
  import type { SiteDocuments } from "#lib/content/site.ts";
  import {
    hasSteps,
    MAX_STEP_PICTURES,
    MAX_STEPS,
    MAX_THREADS,
    THREAD_LIMIT,
  } from "#lib/content/work-fields.ts";
  import AddMenu from "./AddMenu.svelte";
  import Chips from "./Chips.svelte";
  import Field from "./Field.svelte";
  import { filled } from "./filled.ts";
  import Group from "./Group.svelte";
  import { pictureKeys } from "./picture-keys.ts";
  import PicturePicker from "./PicturePicker.svelte";
  import { put } from "./put.ts";
  import { stepLabel } from "./spots.ts";

  type Work = SiteDocuments["work"][number];
  type Step = NonNullable<Work["steps"]>[number];

  let {
    post,
    work,
    group,
    stepToFix,
    problem,
    set,
    onedit,
  }: {
    post: Work;
    work: Array<Work>;
    group: string;
    stepToFix: number | undefined;
    problem: (name: string) => string | undefined;
    set: (name: string, patch: Partial<Work>) => void;
    onedit: () => void;
  } = $props();
  const PICTURE_WIDTH_PX = 1536;
  const options = [
    { id: "The problem", text: "The problem", glyph: "file" },
    { id: "What I did", text: "What I did", glyph: "file" },
    { id: "Result", text: "Result", glyph: "file" },
    { id: "Empty", text: "Empty", glyph: "file" },
  ] satisfies Array<{ id: string; text: string; glyph: "file" }>;

  let selected = $state(0);
  $effect.pre(() => {
    if (stepToFix !== undefined) selected = stepToFix;
  });
  const steps = $derived(post.steps ?? []);
  const idx = $derived(
    Math.min(selected, Math.max(0, steps.length - 1)),
  );
  const step = $derived(steps[idx]);
  const keys = $derived(pictureKeys(step?.pictures ?? []));
  const threadLimitReached = $derived(
    steps.length === 0 && work.filter(hasSteps).length >= MAX_THREADS,
  );

  function write(next: Array<Step>) {
    set("steps!", { steps: next.length ? next : undefined });
  }

  function change(next: Partial<Step>) {
    set(`steps.${idx}.${Object.keys(next)[0]}`, {
      steps: put(steps, idx, next),
    });
  }

  async function addStep(title: string) {
    if (threadLimitReached || steps.length >= MAX_STEPS) return;
    selected = steps.length;
    write([
      ...steps,
      { title: title === "Empty" ? undefined : title, pictures: [] },
    ]);
  }
</script>

<Group label="Thread" active={group === "thread"}>
  {#if group === "thread"}
    {#if threadLimitReached}
      <p>{THREAD_LIMIT}</p>
    {:else if steps.length >= MAX_STEPS}
      <p>Up to {MAX_STEPS} steps in a thread.</p>
    {/if}
    {#if problem("steps") !== undefined}<p>{problem("steps")}</p>{/if}
    <Chips
      name="Steps"
      {idx}
      onpick={(i) => {
        selected = i;
      }}
      onorder={(order) => {
        selected = order.indexOf(idx);
        write(order.flatMap((i) => steps[i] ?? []));
      }}
      onremove={() => write(steps.filter((_, i) => i !== idx))}
      chips={steps.map((el, i) => ({
        id: `step-${i}`,
        label: stepLabel(el.title, i),
        src: el.pictures[0]?.src,
        broken: problem(`steps.${i}.text`) !== undefined,
      }))}
    >
      {#snippet add()}
        <AddMenu
          label="Add step"
          {options}
          onadd={addStep}
          disabled={threadLimitReached || steps.length >= MAX_STEPS}
        />
      {/snippet}
    </Chips>
    {#if step !== undefined}
      {#key idx}
        <Field
          label="Step title"
          name="step-title"
          value={step.title ?? ""}
          onchange={(val) => change({ title: filled(val) })}
        />
        <Field
          label="Step text"
          name="step-text"
          long
          value={step.text ?? ""}
          hint="Add text or a picture to this step."
          problem={problem(`steps.${idx}.text`)}
          onchange={(val) => change({ text: filled(val) })}
        />
        {#each step.pictures as pic, i (keys[i])}
          <PicturePicker
            label={`Picture ${i + 1}`}
            picture={pic}
            shapes={[["Whole", "whole"]]}
            maxWidth={PICTURE_WIDTH_PX}
            onchange={(next) =>
              change({ pictures: put(step.pictures, i, next) })}
            onremove={() =>
              change({
                pictures: step.pictures.filter((_, j) => j !== i),
              })}
          />
        {/each}
        {#if step.pictures.length < MAX_STEP_PICTURES}
          {#key step.pictures.length}
            <PicturePicker
              label="Add picture"
              picture={undefined}
              shapes={[["Whole", "whole"]]}
              maxWidth={PICTURE_WIDTH_PX}
              onchange={(pic) =>
                change({ pictures: [...step.pictures, pic] })}
            />
          {/key}
        {/if}
        {#if problem(`steps.${idx}.pictures`) !== undefined}<p>
            {problem(`steps.${idx}.pictures`)}
          </p>{/if}
      {/key}
    {/if}
  {:else}
    <button class="edit shaped" type="button" onclick={onedit}>
      {steps.length === 0 ? "Start a thread" : "Edit thread"}
    </button>
  {/if}
</Group>

<style>
  .edit {
    justify-self: start;
    min-block-size: var(--touch-size);
    padding-inline: var(--space-3);
    background: var(--color-raised);
  }
</style>
