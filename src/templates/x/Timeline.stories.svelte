<script module lang="ts">
  import { userEvent, within } from "storybook/test";
  import content from "virtual:site";
  import preview from "../../../.storybook/preview";
  import Timeline from "./Timeline.svelte";

  if ("error" in content) throw new Error(content.error);

  const { Story } = preview.meta({
    title: "Components/Timeline",
    component: Timeline,
    args: { site: content.site },
    parameters: { layout: "fullscreen" },
  });
</script>

<Story name="Projects" />
<Story
  name="Media"
  play={async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const el = canvas.getByRole("tab", { name: "Media" });
    await userEvent.click(el);
  }}
/>
<Story
  name="Viewer open"
  play={async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const [el] = canvas.getAllByRole("button", {
      name: /^Open /,
    });
    if (el === undefined) throw new Error("Add a project.");
    await userEvent.click(el);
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
<Story
  name="Hover"
  parameters={{
    pseudo: {
      hover: "a, button, .art",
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
/>
