<script lang="ts">
  import type { Snippet } from "svelte";
  import Button from "./Button.svelte";
  import Sheet from "./Sheet.svelte";

  let {
    title,
    children,
    picture,
    action,
    stay,
    onaction,
  }: {
    title: string;
    children: Snippet;
    picture?: string | undefined;
    action: string;
    stay: string;
    onaction: () => void;
  } = $props();
  let sheet: ReturnType<typeof Sheet>;
  let quiet = $state<HTMLElement>();

  /**
   * Open confirmation with focus on its quiet button.
   *
   * @param from - Control that opened this dialog, if known.
   * @returns Nothing.
   */
  export function show(from?: HTMLElement) {
    sheet.show(from);
    // a second press of Enter must not remove anything.
    quiet?.focus();
  }
</script>

<Sheet bind:this={sheet} {title}>
  {#if picture !== undefined}<img src={picture} alt="" />{/if}
  <p>{@render children()}</p>
  <Button
    kind="final"
    onclick={() => {
      sheet.close();
      onaction();
    }}>{action}</Button
  >
  <Button bind:el={quiet} onclick={() => sheet.close()}>{stay}</Button>
</Sheet>

<style>
  img {
    display: block;
    inline-size: 100%;
    block-size: var(--picker-height);
    border-radius: var(--corner-large);
    object-fit: cover;
  }

  p {
    color: var(--color-soft);
  }
</style>
