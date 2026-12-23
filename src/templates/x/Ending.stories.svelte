<script module lang="ts">
  import content from "virtual:site";
  import preview from "../../../.storybook/preview";
  import Ending from "./Ending.svelte";

  if ("error" in content) throw new Error(content.error);

  const { Story } = preview.meta({
    title: "Components/Ending",
    component: Ending,
    args: { profile: content.site.profile },
  });
</script>

<Story name="Default" />
<Story name="Hover" parameters={{ pseudo: { hover: "a" } }} />
<Story
  name="Focus"
  parameters={{
    pseudo: {
      focusVisible: "a",
    },
  }}
/>
