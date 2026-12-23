<script module lang="ts">
  import content from "virtual:site";
  import preview from "../../../.storybook/preview";
  import MiniAvatar from "./MiniAvatar.svelte";

  if ("error" in content) throw new Error(content.error);

  const { Story } = preview.meta({
    title: "Components/MiniAvatar",
    component: MiniAvatar,
    args: { src: content.site.profile.avatar.src },
  });
</script>

<Story name="Default" />
