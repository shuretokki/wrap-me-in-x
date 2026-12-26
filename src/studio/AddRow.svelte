<script lang="ts">
  import Button from "./Button.svelte";

  let { text, onadd }: { text: string; onadd: () => void } = $props();
</script>

<Button
  kind="quiet"
  icon="plus"
  style="justify-self: start"
  onclick={onadd}
>
  {text}
</Button>
