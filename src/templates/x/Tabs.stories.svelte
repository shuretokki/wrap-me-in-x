<script module lang="ts">
  import { userEvent, within } from "storybook/test";
  import content from "virtual:site";
  import preview from "../../../.storybook/preview";
  import type { Site } from "../../lib/content/schema";
  import Tabs from "./Tabs.svelte";

  if ("error" in content) throw new Error(content.error);
  const { profile } = content.site;

  const { Story } = preview.meta({
    title: "Components/Tabs",
    component: Tabs,
  });
</script>

<script lang="ts">
  import type { Tab, View } from "./Tabs.svelte";

  const tabs: Array<Tab> = [
    { id: "work", label: "Work" },
    { id: "pictures", label: "Pictures" },
    { id: "github", label: "GitHub" },
  ];
  let view = $state<View>("work");
</script>

{#snippet panel(topBar: Site["topBar"])}
  <div class="component-frame">
    <Tabs
      {tabs}
      {view}
      {topBar}
      avatar={profile.avatar.src}
      onselect={(next) => {
        view = next;
      }}
    >
      <p>
        {tabs.find(({ id }) => id === view)?.label} by {profile.name}
      </p>
    </Tabs>
  </div>
{/snippet}

<Story name="Work">
  {#snippet template()}{@render panel("name")}{/snippet}
</Story>
<Story
  name="Pictures"
  play={async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const el = canvas.getByRole("tab", { name: "Pictures" });
    await userEvent.click(el);
  }}
>
  {#snippet template()}{@render panel("name")}{/snippet}
</Story>
<Story
  name="Hover"
  parameters={{
    pseudo: {
      hover: "[role=tab]",
    },
  }}
>
  {#snippet template()}{@render panel("name")}{/snippet}
</Story>
<Story
  name="Focus"
  parameters={{
    pseudo: {
      focusVisible: "button",
    },
  }}
>
  {#snippet template()}{@render panel("tabs")}{/snippet}
</Story>
<Story
  name="Settings open"
  play={async ({ canvasElement }) => {
    const el = within(canvasElement).getByRole("button", {
      name: "Settings",
    });
    await userEvent.click(el);
  }}
  parameters={{ pseudo: { hover: "button" } }}
>
  {#snippet template()}{@render panel("tabs")}{/snippet}
</Story>
