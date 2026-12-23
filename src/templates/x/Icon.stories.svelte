<script module lang="ts">
  import preview from "../../../.storybook/preview";
  import Icon from "./Icon.svelte";

  const { Story } = preview.meta({
    title: "Components/Icon",
    component: Icon,
  });
</script>

<Story name="Default" args={{ name: "star" }} />
<Story name="Navigation" args={{ name: "left" }} />
<Story name="Settings" args={{ name: "more" }} />
