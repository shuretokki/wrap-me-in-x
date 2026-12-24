<script lang="ts">
  import { linkLabel } from "../lib/content/links";
  import type { Work } from "../lib/content/schema";
  import Field from "./Field.svelte";
  import Group from "./Group.svelte";
  import { put } from "./put";

  interface Props {
    post: Work;
    active: boolean;
    /** Most links in one post. */
    max: number;
    problem: (name: string) => string | undefined;
    set: (name: string, next: Partial<Work>) => void;
  }

  let { post, active, max, problem, set }: Props = $props();
</script>

<Group label="Links" {active}>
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
  {#if post.links.length < max}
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

<style>
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
    border-block-end: var(--line-width) solid var(--color-line);
    padding-block-end: var(--space-2);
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
