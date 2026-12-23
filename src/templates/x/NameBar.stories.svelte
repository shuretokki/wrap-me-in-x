<script module lang="ts">
  import { userEvent, within } from "storybook/test";
  import content from "virtual:site";
  import preview from "../../../.storybook/preview";
  import NameBar from "./NameBar.svelte";

  if ("error" in content) throw new Error(content.error);
  const { profile, projects } = content.site;

  const { Story } = preview.meta({
    title: "Components/NameBar",
    component: NameBar,
    args: {
      name: profile.name,
      avatar: profile.avatar.src,
      count: `${projects.length} projects`,
      still: true,
      arrived: true,
    },
  });
</script>

<Story name="Default" />
<Story name="Travelling name" args={{ still: false }} />
<Story
  name="Long name"
  args={{ name: "A remarkably long name ".repeat(4) }}
/>
<Story
  name="Focus"
  parameters={{
    pseudo: {
      focusVisible: "button",
    },
  }}
/>
<Story
  name="Settings open"
  play={async ({ canvasElement }) => {
    const el = within(canvasElement).getByRole("button", {
      name: "Settings",
    });
    await userEvent.click(el);
  }}
  parameters={{ pseudo: { hover: "button" } }}
/>
