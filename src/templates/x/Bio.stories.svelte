<script module lang="ts">
  import preview from "../../../.storybook/preview";
  import Bio from "./Bio.svelte";

  const { Story } = preview.meta({
    title: "Components/Bio",
    component: Bio,
    args: { text: "Makes small, careful things for screens." },
  });
</script>

<Story name="Short" />
<Story
  name="Long"
  args={{
    text: "Makes small, careful things for screens. ".repeat(20),
  }}
/>
