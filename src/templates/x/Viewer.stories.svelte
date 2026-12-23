<script module lang="ts">
  import { userEvent, within } from "storybook/test";
  import preview from "../../../.storybook/preview";
  import ViewerDemo from "../../../.storybook/ViewerDemo.svelte";

  const { Story } = preview.meta({
    title: "Components/Viewer",
    component: ViewerDemo,
  });

  async function open({
    canvasElement,
  }: {
    canvasElement: HTMLElement;
  }) {
    const canvas = within(canvasElement);
    const [el] = canvas.getAllByRole("button", {
      name: /^Open /,
    });
    if (el === undefined) throw new Error("Add a project.");
    await userEvent.click(el);
  }
</script>

<Story name="Default" />
<Story name="Open" play={open} />
<Story
  name="Hover"
  play={open}
  parameters={{
    pseudo: {
      hover: "dialog button",
    },
  }}
/>
<Story
  name="Focus"
  play={open}
  parameters={{
    pseudo: {
      focusVisible: "dialog button",
    },
  }}
/>
<Story
  name="Pressed picture"
  play={async ({ canvasElement }) => {
    await open({ canvasElement });
    const canvas = within(canvasElement);
    const el = await canvas.findByRole("button", {
      name: /^Show /,
    });
    await userEvent.click(el);
  }}
/>
