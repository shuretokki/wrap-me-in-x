<script module lang="ts">
  import { fn, userEvent, within } from "storybook/test";
  import content from "virtual:site";
  import preview from "#storybook/preview.ts";
  import ProfileHeader from "./ProfileHeader.svelte";

  if ("error" in content) throw new Error(content.error);

  const { Story } = preview.meta({
    title: "Components/ProfileHeader",
    component: ProfileHeader,
    args: {
      profile: content.site.profile,
      postCount: content.site.work.length,
      count: "3 posts",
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
