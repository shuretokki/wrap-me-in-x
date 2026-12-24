<script module lang="ts">
  import { fn, userEvent, within } from "storybook/test";
  import content from "virtual:site";
  import { profileNumbers } from "../../lib/content/counts";
  import preview from "../../../.storybook/preview";
  import ProfileHeader from "./ProfileHeader.svelte";

  if ("error" in content) throw new Error(content.error);

  const { Story } = preview.meta({
    title: "Components/ProfileHeader",
    component: ProfileHeader,
    args: {
      profile: content.site.profile,
      numbers: profileNumbers(content.site),
      count: "3 projects",
      travels: false,
      onarrive: fn(),
      onfit: fn(),
    },
  });
</script>

<Story name="Default" />
<Story
  name="Hover"
  parameters={{
    pseudo: {
      hover: ".follow",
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
<Story
  name="Pressed pictures"
  play={async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const buttons = canvas.queryAllByRole("button", {
      pressed: false,
    });
    for (const el of buttons) await userEvent.click(el);
  }}
/>
