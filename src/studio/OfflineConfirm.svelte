<script lang="ts">
  import Confirm from "./Confirm.svelte";

  let { onaction }: { onaction: () => void } = $props();
  let confirm: ReturnType<typeof Confirm>;

  /**
   * Ask before taking a page offline.
   * @param from - Control that opened this confirmation.
   * @returns Nothing.
   */
  export function show(from: HTMLElement) {
    confirm.show(from);
  }
</script>

<Confirm
  bind:this={confirm}
  title="Take your page offline?"
  note={"Visitors can't open it until you publish again. " +
    "Your draft and address stay."}
  action="Yes, take offline"
  stay="Keep it online"
  {onaction}
/>
