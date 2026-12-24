<script lang="ts">
  import InkPicture from "../../lib/components/InkPicture.svelte";
  import type { Picture, Work } from "../../lib/content/schema";

  interface Props {
    picture: Picture;
    label: string;
    shows?: Work["shows"];
    onopen: () => void;
    /** Pictures that did not fit beside this one. */
    more?: number;
  }

  let { picture, label, shows, onopen, more = 0 }: Props = $props();
  let trigger: HTMLButtonElement;

  /**
   * Find this picture's button.
   *
   * @returns Button that opens this picture.
   */
  export function button() {
    return trigger;
  }
</script>

<button
  bind:this={trigger}
  type="button"
  aria-label={label}
  onclick={onopen}
>
  <InkPicture {picture} {shows} />
  {#if more > 0}<span>+{more}</span>{/if}
</button>

<style>
  button {
    position: relative;
    display: block;
    overflow: hidden;
    inline-size: 100%;
    block-size: 100%;
    min-block-size: 0;
  }

  span {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--color-ink), transparent 40%);
    color: var(--color-page);
    font: 600 var(--font-profile)/1 var(--font-heading);
  }
</style>
