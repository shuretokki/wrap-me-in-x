<script module lang="ts">
  import preview from "../../.storybook/preview";
  import MotionDemo from "../../.storybook/MotionDemo.svelte";
  import ViewerDemo from "../../.storybook/ViewerDemo.svelte";

  const { Story } = preview.meta({
    title: "Motion/Timing",
    component: MotionDemo,
  });
</script>

<Story
  name="Quick"
  args={{
    pace: "--motion-quick",
    curve: "--ease-settle",
  }}
/>
<Story
  name="Base"
  args={{
    pace: "--motion-base",
    curve: "--ease-settle",
  }}
/>
<Story
  name="Grow"
  args={{
    pace: "--motion-grow",
    curve: "--ease-travel",
  }}
/>
<Story
  name="Shrink"
  args={{
    pace: "--motion-shrink",
    curve: "--ease-travel",
  }}
/>
<Story
  name="Reveal"
  args={{
    pace: "--motion-reveal",
    curve: "ease-in-out",
  }}
/>
<Story name="Viewer open and close">
  {#snippet template()}
    <p>Open a picture. Close with Escape or Close.</p>
    <ViewerDemo />
  {/snippet}
</Story>
