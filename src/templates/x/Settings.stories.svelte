<script module lang="ts">
  import { userEvent, within } from "storybook/test";
  import preview from "../../../.storybook/preview";
  import Settings from "./Settings.svelte";

  const { Story } = preview.meta({
    title: "Components/Settings",
    component: Settings,
  });
</script>

<Story name="Default" />
<Story
  name="Hover"
  parameters={{
    pseudo: {
      hover: "button",
    },
  }}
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
  name="Open"
  play={async ({ canvasElement }) => {
    const el = within(canvasElement).getByRole("button", {
      name: "Settings",
    });
    await userEvent.click(el);
  }}
  parameters={{ pseudo: { hover: ".panel button" } }}
/>
