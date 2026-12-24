<script module lang="ts">
  import content from "virtual:site";
  import preview from "../../../.storybook/preview";
  import { FOOTER_WORDS } from "../../lib/content/site";
  import Footer from "./Footer.svelte";

  if ("error" in content) throw new Error(content.error);

  const { Story } = preview.meta({
    title: "Components/Footer",
    component: Footer,
    args: {
      profile: content.site.profile,
      footer: { ...FOOTER_WORDS, image: "default" },
    },
  });
</script>

<Story name="Default" />
<Story name="Hover" parameters={{ pseudo: { hover: "a" } }} />
<Story
  name="Focus"
  parameters={{
    pseudo: {
      focusVisible: "a",
    },
  }}
/>
<Story
  name="Own words, no picture"
  args={{
    footer: { title: "Say hello", text: "", image: "none" },
  }}
/>
