<script lang="ts">
  import type { ComponentProps } from "svelte";
  import Button from "./Button.svelte";
  import type Glyph from "./Glyph.svelte";

  type Props = Omit<
    ComponentProps<typeof Button>,
    "children" | "icon" | "round"
  > & {
    label: string;
    icon: ComponentProps<typeof Glyph>["name"];
  };

  let {
    label,
    icon,
    kind = "quiet",
    el = $bindable(),
    ...attrs
  }: Props = $props();
</script>

<Button {...attrs} bind:el {kind} {icon} aria-label={label} round />
