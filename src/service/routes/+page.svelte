<script lang="ts">
  import { page } from "$app/state";
  import Frame from "#product/Frame.svelte";
  import Landing from "#product/Landing.svelte";
</script>

<Frame>
  <Landing origin={page.url.origin} />
</Frame>
