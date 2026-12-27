<script lang="ts">
  import type { Picture } from "#lib/content/schema.ts";
  import { isBlank } from "./blank";
  import IconButton from "./IconButton.svelte";

  let {
    avatar,
    onclick,
    el = $bindable(),
  }: {
    avatar: Picture;
    onclick: () => void;
    el?: HTMLElement | undefined;
  } = $props();
</script>

<header>
  <p>Wrap me in X</p>
  <IconButton
    label="Account"
    icon="user"
    kind="normal"
    image={isBlank(avatar) ? undefined : avatar.src}
    bind:el
    {onclick}
  />
</header>

<style>
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    color: var(--color-soft);
    font-size: var(--text-label);
    font-weight: var(--weight-label);
  }

  @media (width >= 56.25em) {
    header {
      display: none;
    }
  }
</style>
