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
    image?: string | undefined;
  };

  let {
    label,
    icon,
    image,
    kind = "quiet",
    busy = false,
    el = $bindable(),
    ...attrs
  }: Props = $props();
</script>

<Button
  {...attrs}
  bind:el
  {kind}
  {busy}
  icon={image === undefined ? icon : undefined}
  aria-label={label}
  round
>
  {#if image !== undefined && !busy}
    <img src={image} alt="" />
  {/if}
</Button>

<style>
  img {
    inline-size: calc(var(--touch-size) - 2 * var(--space-1));
    block-size: calc(var(--touch-size) - 2 * var(--space-1));
    border-radius: var(--corner-control);
    object-fit: cover;
  }
</style>
