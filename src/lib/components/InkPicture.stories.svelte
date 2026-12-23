<script module lang="ts">
  import { mocked, userEvent, within } from "storybook/test";
  import content from "virtual:site";
  import preview from "../../../.storybook/preview";
  import { inkPress } from "../ink/plates";
  import InkPicture from "./InkPicture.svelte";

  if ("error" in content) throw new Error(content.error);
  const { avatar: picture } = content.site.profile;
  const label = "Show profile picture in full colour";

  const { Story } = preview.meta({
    title: "Components/InkPicture",
    component: InkPicture,
    args: { picture, eager: true },
  });
</script>

{#snippet show(args: Parameters<typeof InkPicture>[1])}
  <div class="component-frame component-picture">
    <InkPicture {...args} />
  </div>
{/snippet}

<Story name="Default" template={show} />
<Story name="Toggle" args={{ toggle: label }} template={show} />
<Story
  name="Decorative"
  args={{ decorative: true }}
  template={show}
/>
<Story
  name="Focus"
  args={{ toggle: label }}
  template={show}
  parameters={{ pseudo: { focusVisible: "button" } }}
/>
<Story
  name="Pressed"
  args={{ toggle: label }}
  template={show}
  play={async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const el = canvas.getByRole("button", { name: label });
    await userEvent.click(el);
  }}
/>
<Story
  name="Disabled"
  args={{ toggle: label }}
  template={show}
  beforeEach={() => {
    mocked(inkPress).mockReturnValue(null);
    return () => mocked(inkPress).mockReset();
  }}
/>
