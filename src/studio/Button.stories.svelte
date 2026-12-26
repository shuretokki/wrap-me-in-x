<script module lang="ts">
  import preview from "#storybook/preview.ts";
  import Button from "./Button.svelte";
  import IconButton from "./IconButton.svelte";
  import "./density.css";
  import "./theme.css";

  const { Story } = preview.meta({
    title: "Studio/Button",
    component: Button,
  });
</script>

<Story name="Kinds">
  {#snippet template()}
    <div class="studio samples">
      <Button kind="main">Publish</Button>
      <Button>Change address</Button>
      <Button kind="danger">Remove post</Button>
      <Button kind="final">Delete account</Button>
      <Button kind="quiet">Cancel</Button>
    </div>
  {/snippet}
</Story>

<Story name="States and icons">
  {#snippet template()}
    <div class="studio samples">
      <Button kind="main" busy>Publish</Button>
      <Button off>Change address</Button>
      <Button icon="link">Copy link</Button>
      <Button href="#view" icon="eye">View</Button>
      <IconButton label="Close" icon="close" />
      <IconButton label="Back" icon="chevron" kind="normal" />
      <IconButton label="Close" icon="close" off />
      <IconButton label="Refresh" icon="loading" busy />
    </div>
  {/snippet}
</Story>

<style>
  .samples {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    padding: var(--space-4);
    background: var(--color-page);
  }
</style>
