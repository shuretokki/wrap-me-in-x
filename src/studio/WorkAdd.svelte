<script lang="ts">
  import type { ComponentProps } from "svelte";
  import type { Work } from "#lib/content/schema.ts";
  import { MAX_POSTS } from "#lib/content/work-fields.ts";
  import AddMenu from "./AddMenu.svelte";
  import { blank } from "./blank";
  import type { Draft } from "./draft.svelte";
  import type Glyph from "./Glyph.svelte";

  type Kind = "project" | "note" | "compare";
  const options = [
    { id: "project", text: "Project", glyph: "briefcase" },
    { id: "note", text: "Note", glyph: "file" },
    { id: "compare", text: "Before and after", glyph: "image" },
  ] satisfies Array<{
    id: Kind;
    text: string;
    glyph: ComponentProps<typeof Glyph>["name"];
  }>;
  let {
    draft,
    onopen,
  }: {
    draft: Draft;
    onopen: (id: string, field?: string) => Promise<void>;
  } = $props();

  async function add(kind: Kind) {
    const work = draft.docs.work;
    if (work.length >= MAX_POSTS) {
      return;
    }
    const project = kind === "project";
    const compare = kind === "compare";
    const post: Work = {
      id: crypto.randomUUID(),
      title: project ? "New post" : undefined,
      text: project ? "Say what it is in a sentence or two." : "",
      pictures: compare ? [blank, blank] : project ? [blank] : [],
      compare: compare || undefined,
      links: [],
      credits: [],
    };
    draft.change("work.add!", { work: [post, ...work] });
    const focus =
      kind === "note" && matchMedia("(pointer: fine)").matches;
    await onopen(post.id, focus ? "text" : undefined);
  }
</script>

<AddMenu
  label="Add post"
  {options}
  onadd={add}
  disabled={draft.docs.work.length >= MAX_POSTS}
/>
