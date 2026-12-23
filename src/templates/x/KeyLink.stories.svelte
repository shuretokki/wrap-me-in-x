<script module lang="ts">
  import preview from "../../../.storybook/preview";
  import KeyLink from "./KeyLink.svelte";

  const { Story } = preview.meta({
    title: "Components/KeyLink",
    component: KeyLink,
    args: {
      href: "https://example.com",
      text: "Follow",
      label: "Follow on GitHub",
    },
  });
</script>

<Story name="Default" />
<Story name="Hover" parameters={{ pseudo: { hover: ".key" } }} />
<Story
  name="Focus"
  parameters={{ pseudo: { focusVisible: ".key" } }}
/>
<Story
  name="Pressed"
  parameters={{ pseudo: { active: ".key" } }}
/>
<Story
  name="Long text"
  args={{
    text: "Say hi before this project starts",
    label: undefined,
  }}
/>
<Story
  name="Joined script"
  args={{ text: "مرحبا", label: undefined }}
/>
