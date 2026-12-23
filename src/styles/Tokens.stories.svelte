<script module lang="ts">
  import preview from "../../.storybook/preview";
  import TokenGroup from "../../.storybook/TokenGroup.svelte";

  const { Story } = preview.meta({
    title: "Tokens/Design",
    component: TokenGroup,
  });
</script>

<Story name="Colours" args={{ group: "color" }} />
<Story name="Spacing" args={{ group: "space" }} />
<Story name="Fonts" args={{ group: "font" }} />
<Story name="Notched corners" args={{ group: "notch" }} />
