<script module lang="ts">
  import { fn } from "storybook/test";
  import content from "virtual:site";
  import preview from "../../../.storybook/preview";
  import Post from "./Post.svelte";

  if ("error" in content) throw new Error(content.error);
  const [project] = content.site.projects;
  if (project === undefined) throw new Error("Add a project.");

  const { Story } = preview.meta({
    title: "Components/Post",
    component: Post,
    args: { project, author: content.site.profile, onopen: fn() },
  });
</script>

<Story name="Default" args={{ first: true }} />
<Story name="Media" args={{ media: true }} />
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
