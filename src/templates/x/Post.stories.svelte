<script module lang="ts">
  import { fn } from "storybook/test";
  import content from "virtual:site";
  import preview from "../../../.storybook/preview";
  import Post from "./Post.svelte";

  if ("error" in content) throw new Error(content.error);
  const [entry] = content.site.work;
  if (entry === undefined) throw new Error("Add a post.");

  const { Story } = preview.meta({
    title: "Components/Post",
    component: Post,
    args: { entry, author: content.site.profile, onopen: fn() },
  });
</script>

<Story name="Default" args={{ first: true }} />
<Story
  name="Several pictures"
  args={{
    entry: {
      ...entry,
      pictures: content.site.work.flatMap(({ pictures }) => [
        ...pictures,
        ...pictures,
      ]),
    },
  }}
/>
<Story
  name="Words and a link"
  args={{ entry: { ...entry, pictures: [] } }}
/>
<Story name="Picture open" args={{ viewed: true }} />
<Story
  name="Hover"
  parameters={{
    pseudo: {
      hover: ".art, .actions a, .actions button",
    },
  }}
/>
<Story
  name="Focus"
  parameters={{
    pseudo: {
      focusVisible: "a, button",
    },
  }}
/>
