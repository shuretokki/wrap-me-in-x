<script lang="ts">
  import Dialog from "./Dialog.svelte";

  let { onreset }: { onreset: () => void } = $props();
  let dialog: ReturnType<typeof Dialog>;

  /** Open this dialog above our studio. */
  export function show() {
    dialog.show();
  }
</script>

<Dialog
  bind:this={dialog}
  title="Publishing comes later"
  action="Start over"
  stay="Keep editing"
  onaction={onreset}
>
  This is a first try of our studio. Your draft stays in this browser,
  and nobody else can see it.
</Dialog>
