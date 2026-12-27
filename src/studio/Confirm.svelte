<script lang="ts">
  import type { Snippet } from "svelte";
  import Button from "./Button.svelte";
  import ButtonGroup from "./ButtonGroup.svelte";
  import Sheet from "./Sheet.svelte";

  let {
    title,
    note,
    children,
    picture,
    action,
    stay,
    onaction,
    locked = false,
    keepOpen = false,
  }: {
    title: string;
    note: string;
    children?: Snippet;
    picture?: string | undefined;
    action: string;
    stay: string;
    onaction: () => void;
    locked?: boolean;
    keepOpen?: boolean;
  } = $props();
  let sheet: ReturnType<typeof Sheet>;

  /**
   * Open confirmation with focus on its quiet button.
   *
   * @param from - Control that opened this dialog, if known.
   * @returns Nothing.
   */
  export function show(from?: HTMLElement) {
    sheet.show(from);
  }

  /**
   * Close this confirmation when its action finishes.
   * @returns Nothing.
   */
  export function close() {
    sheet.close();
  }
</script>

<Sheet bind:this={sheet} {title} {locked}>
  {#if picture !== undefined}<img src={picture} alt="" />{/if}
  <p>{note}</p>
  {@render children?.()}
  <ButtonGroup>
    <Button
      kind="final"
      busy={locked}
      onclick={() => {
        if (!keepOpen) sheet.close();
        onaction();
      }}>{action}</Button
    >
    <Button kind="quiet" autofocus off={locked} onclick={close}
      >{stay}</Button
    >
  </ButtonGroup>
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
